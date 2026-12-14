"""Fill an empty database with the sample data the app currently hard-codes.

Run from the backend/ folder, after `alembic upgrade head`:
    python -m scripts.seed

It is safe to run twice: if the sample data is already there it does nothing.

Sample logins (password: the SEED_PASSWORD in .env, or "Password123"):
    maker        admin@abcfoods.com        (ABC Foods Pvt Ltd)
    maker        research@bloomsample.in   (Bloom Sample Research)
    contributor  jane.doe@example.com      (Jane Doe)
    contributor  user123@example.com ... user999@example.com
    admin        admin@bloomsurvey.in      (processes withdrawals)
"""

import sys
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import SessionLocal
from app.models import (
    Answer,
    Category,
    Company,
    ContributorProfile,
    Notification,
    NotificationType,
    Question,
    QuestionOption,
    QuestionType,
    Response,
    ResponseStatus,
    SupportTicket,
    Survey,
    SurveyStatus,
    TicketStatus,
    TransactionType,
    User,
    UserPreferences,
    UserRole,
    VerificationStatus,
    Voucher,
    VoucherRedemption,
    WalletTransaction,
    Withdrawal,
    WithdrawalStatus,
)
from app.security import hash_password

MARKER_EMAIL = "admin@abcfoods.com"


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


NOW = utcnow()


def days_ago(n: float) -> datetime:
    return NOW - timedelta(days=n)


def days_ahead(n: float) -> datetime:
    return NOW + timedelta(days=n)


# --------------------------------------------------------------------------- helpers


def make_user(db: Session, email: str, role: UserRole, password_hash: str, phone: str | None = None) -> User:
    user = User(email=email, role=role, password_hash=password_hash, phone=phone)
    db.add(user)
    db.flush()
    return user


def make_contributor(db: Session, email: str, full_name: str, password_hash: str, **profile) -> ContributorProfile:
    user = make_user(db, email, UserRole.CONTRIBUTOR, password_hash, profile.pop("phone", None))
    contributor = ContributorProfile(user_id=user.id, full_name=full_name, **profile)
    db.add(contributor)
    db.flush()
    return contributor


def make_survey(db: Session, company: Company, category: Category, title: str, questions: list[tuple], **fields) -> Survey:
    """questions: (type, text) or (type, text, [options])."""
    survey = Survey(company_id=company.user_id, category_id=category.id, title=title, **fields)
    for q_pos, spec in enumerate(questions, start=1):
        q_type, q_text, *rest = spec
        question = Question(position=q_pos, type=q_type, text=q_text)
        for o_pos, o_text in enumerate(rest[0] if rest else [], start=1):
            question.options.append(QuestionOption(position=o_pos, text=o_text))
        survey.questions.append(question)
    db.add(survey)
    db.flush()
    return survey


def make_response(db: Session, survey: Survey, contributor: ContributorProfile, status: ResponseStatus,
                  answers: list, submitted_at: datetime | None = None, feedback: str | None = None) -> Response:
    """answers: one entry per question, in order.
    single -> "Option text", multiple -> ["A", "B"], rating -> 4, text -> "free text", None -> unanswered
    """
    response = Response(
        survey_id=survey.id,
        contributor_id=contributor.user_id,
        status=status,
        started_at=(submitted_at or NOW) - timedelta(minutes=survey.estimated_minutes or 5),
        submitted_at=submitted_at,
        reviewed_at=submitted_at + timedelta(hours=6)
        if submitted_at and status in (ResponseStatus.APPROVED, ResponseStatus.REJECTED)
        else None,
        review_feedback=feedback,
    )
    for question, value in zip(survey.questions, answers):
        if value is None:
            continue
        options = {o.text: o.id for o in question.options}
        if question.type == QuestionType.SINGLE:
            response.answers.append(Answer(question_id=question.id, option_id=options[value]))
        elif question.type == QuestionType.MULTIPLE:
            for choice in value:
                response.answers.append(Answer(question_id=question.id, option_id=options[choice]))
        elif question.type == QuestionType.RATING:
            response.answers.append(Answer(question_id=question.id, rating_value=value))
        else:
            response.answers.append(Answer(question_id=question.id, text_value=value))
    db.add(response)
    db.flush()
    return response


def add_transaction(db: Session, contributor: ContributorProfile, tx_type: TransactionType, amount: str,
                    description: str, when: datetime, reference: tuple[str, int] | None = None) -> None:
    amount_dec = Decimal(amount)
    db.add(WalletTransaction(
        user_id=contributor.user_id,
        type=tx_type,
        amount=amount_dec,
        description=description,
        reference_type=reference[0] if reference else None,
        reference_id=reference[1] if reference else None,
        created_at=when,
    ))
    contributor.wallet_balance = (contributor.wallet_balance or Decimal("0")) + amount_dec


# --------------------------------------------------------------------------- seed


def seed(db: Session, password: str) -> None:
    pw_hash = hash_password(password)  # hashed once; every sample account shares it

    # Categories (dashboard, discover and company screens)
    categories = {
        name: Category(name=name, icon=icon)
        for name, icon in [
            ("Shopping", "🛍️"), ("Education", "🎓"), ("Technology", "💻"), ("Lifestyle", "☕"),
            ("Food & Beverage", "🍫"), ("Events", "🎉"), ("Product", "📦"), ("Health", "🩺"),
        ]
    }
    db.add_all(categories.values())

    # Vouchers (UserRewardsScreen)
    db.add_all([
        Voucher(name="Amazon Gift Card", cost=Decimal("500"), icon="🛒"),
        Voucher(name="Google Play Voucher", cost=Decimal("300"), icon="🎮"),
        Voucher(name="Starbucks Coffee", cost=Decimal("200"), icon="☕"),
        Voucher(name="Uber Ride Credit", cost=Decimal("400"), icon="🚗"),
    ])
    db.flush()
    amazon = db.scalar(select(Voucher).where(Voucher.name == "Amazon Gift Card"))

    # ---- Makers (CompanyProfileScreen) ----
    abc_user = make_user(db, MARKER_EMAIL, UserRole.MAKER, pw_hash, "9876543210")
    abc = Company(
        user_id=abc_user.id,
        company_name="ABC Foods Pvt Ltd",
        industry="Food & Beverage",
        website="https://www.abcfoods.com",
        address="123 Food Street, Coimbatore, Tamil Nadu, 641001",
        bio="We create delightful food experiences and value customer feedback to improve our products.",
        verification_status=VerificationStatus.VERIFIED,
    )
    research_user = make_user(db, "research@bloomsample.in", UserRole.MAKER, pw_hash, "9876500000")
    research = Company(
        user_id=research_user.id,
        company_name="Bloom Sample Research",
        industry="Market Research",
        bio="Sample company that owns the surveys contributors see in the app.",
        verification_status=VerificationStatus.VERIFIED,
    )
    db.add_all([abc, research])
    db.add(UserPreferences(user_id=abc_user.id, notification_prefs={
        "surveyApproval": True, "responseTarget": True, "lowBudget": True, "deadlineReminder": True,
        "newResponses": False, "aiReport": True, "paymentAlert": True, "verificationAlert": True,
    }))
    db.flush()

    # ---- Admin (processes withdrawal requests) ----
    admin = make_user(db, "admin@bloomsurvey.in", UserRole.ADMIN, pw_hash)
    db.add(UserPreferences(user_id=admin.id))

    # ---- Contributors ----
    jane = make_contributor(
        db, "jane.doe@example.com", "Jane Doe", pw_hash,
        phone="9876543210", dob=date(1998, 8, 15), gender="Female",
        location="Coimbatore, Tamil Nadu", education="B.Tech Computer Science",
        occupation="Software Developer", interests=["Technology", "Shopping", "Food", "Travel"],
    )
    db.add(UserPreferences(
        user_id=jane.user_id,
        notification_prefs={"push": True, "email": False, "sms": True},
        privacy_prefs={"publicProfile": True, "dataSharing": False},
    ))
    others = {
        name: make_contributor(db, f"{name.lower()}@example.com", name, pw_hash)
        for name in ["User123", "User456", "User789", "User999"]
    }

    # ---- ABC Foods surveys (MySurveys, Published, Drafts, Responses screens) ----
    customer_feedback = make_survey(
        db, abc, categories["Food & Beverage"], "Customer Feedback Survey",
        [
            (QuestionType.SINGLE, "How satisfied are you with our product?",
             ["Very Satisfied", "Satisfied", "Neutral", "Dissatisfied"]),
            (QuestionType.TEXT, "What is your favorite flavor?"),
            (QuestionType.SINGLE, "How often do you purchase our products?",
             ["Once a week", "Once a month", "Rarely"]),
        ],
        description="Tell us what you think of our products.",
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("20"), target_responses=500,
        estimated_minutes=3, published_at=days_ago(23), ends_at=days_ahead(17), share_slug="customer-feedback",
    )
    event_registration = make_survey(
        db, abc, categories["Events"], "Event Registration Survey",
        [
            (QuestionType.TEXT, "Will you attend the upcoming event?"),
            (QuestionType.TEXT, "How many guests will you bring?"),
        ],
        description="Help us plan our tasting event.",
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("15"), target_responses=400,
        estimated_minutes=2, published_at=days_ago(25), ends_at=days_ahead(12), share_slug="event-registration",
    )
    make_survey(
        db, abc, categories["Product"], "Product Review Survey",
        [
            (QuestionType.RATING, "How would you rate our new range?"),
            (QuestionType.TEXT, "What should we improve?"),
        ],
        status=SurveyStatus.CLOSED, reward_per_response=Decimal("25"), target_responses=512,
        estimated_minutes=4, published_at=days_ago(28), ends_at=days_ago(10), closed_at=days_ago(10),
        share_slug="product-review",
    )
    make_survey(
        db, abc, categories["Education"], "College Survey 2026",
        [(QuestionType.SINGLE, "Which year are you in?", ["1st", "2nd", "3rd", "4th"])],
        status=SurveyStatus.DRAFT, target_responses=200, draft_step=2,
    )
    make_survey(
        db, abc, categories["Technology"], "Tech Trends Survey",
        [(QuestionType.TEXT, "Which new technology excites you most?")],
        status=SurveyStatus.DRAFT, draft_step=2,
    )
    make_survey(
        db, abc, categories["Education"], "Student Interest Survey",
        [(QuestionType.MULTIPLE, "Which subjects interest you?", ["Science", "Arts", "Commerce", "Sports"])],
        status=SurveyStatus.DRAFT, draft_step=2,
    )
    make_survey(
        db, abc, categories["Product"], "Product Idea Survey",
        [(QuestionType.TEXT, "What product would you like us to make next?")],
        status=SurveyStatus.DRAFT, draft_step=1,
    )

    # Company-side responses (ResponsesScreen)
    make_response(db, customer_feedback, others["User123"], ResponseStatus.SUBMITTED,
                  ["Very Satisfied", "Dark Chocolate", "Once a week"], submitted_at=days_ago(23))
    make_response(db, customer_feedback, others["User456"], ResponseStatus.SUBMITTED,
                  ["Satisfied", "Vanilla", "Once a month"], submitted_at=days_ago(23))
    make_response(db, event_registration, others["User789"], ResponseStatus.SUBMITTED,
                  ["Yes, definitely.", "2"], submitted_at=days_ago(23))
    make_response(db, event_registration, others["User999"], ResponseStatus.FLAGGED,
                  ["Maybe", "0"], submitted_at=days_ago(23))

    # ---- Surveys contributors see (UserDashboard, Discover, SurveyParticipation) ----
    shopping = make_survey(
        db, research, categories["Shopping"], "Shopping Preferences 2026",
        [
            (QuestionType.SINGLE, "How often do you shop online?", ["Daily", "Weekly", "Monthly", "Rarely", "Never"]),
            (QuestionType.MULTIPLE, "Which platforms do you use for shopping? (Select all that apply)",
             ["Amazon", "Flipkart", "Myntra", "Ajio", "Local Stores"]),
            (QuestionType.RATING, "How satisfied are you with your recent shopping experience?"),
            (QuestionType.TEXT, "What is the one thing that would improve your online shopping experience?"),
            (QuestionType.SINGLE, "Would you recommend us to a friend?", ["Yes", "No", "Maybe"]),
        ],
        description="Help us understand how you shop online and what features matter most to you.",
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("20"), target_responses=300,
        estimated_minutes=5, published_at=days_ago(30), ends_at=days_ahead(20), share_slug="shopping-preferences",
    )
    food = make_survey(
        db, research, categories["Food & Beverage"], "Food Habits Survey",
        [
            (QuestionType.SINGLE, "How often do you eat out?", ["Daily", "Weekly", "Monthly", "Rarely"]),
            (QuestionType.TEXT, "What is your favourite cuisine?"),
        ],
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("15"), target_responses=250,
        estimated_minutes=4, published_at=days_ago(45), ends_at=days_ahead(1), share_slug="food-habits",
    )
    lifestyle = make_survey(
        db, research, categories["Lifestyle"], "Lifestyle Choices Survey",
        [
            (QuestionType.SINGLE, "How many hours do you sleep?", ["Under 6", "6-8", "Over 8"]),
            (QuestionType.RATING, "How balanced does your week feel?"),
        ],
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("30"), target_responses=200,
        estimated_minutes=8, published_at=days_ago(5), ends_at=days_ahead(25), share_slug="lifestyle-choices",
    )
    make_survey(
        db, research, categories["Health"], "Fitness Tracking Apps",
        [
            (QuestionType.SINGLE, "Do you use a fitness app?", ["Yes", "No"]),
            (QuestionType.TEXT, "Which features matter most to you?"),
        ],
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("25"), target_responses=150,
        estimated_minutes=6, published_at=days_ago(2), ends_at=days_ahead(28), share_slug="fitness-apps",
    )
    tech = make_survey(
        db, research, categories["Technology"], "Tech Usage Trends",
        [
            (QuestionType.SINGLE, "How many hours a day do you use your phone?", ["Under 2", "2-4", "4-6", "Over 6"]),
            (QuestionType.MULTIPLE, "Which devices do you own?", ["Laptop", "Tablet", "Smartwatch", "Smart speaker"]),
            (QuestionType.TEXT, "Which app could you not live without?"),
        ],
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("30"), target_responses=400,
        estimated_minutes=8, published_at=days_ago(50), ends_at=days_ahead(10), share_slug="tech-usage",
    )
    make_survey(
        db, research, categories["Health"], "Healthcare Accessibility",
        [(QuestionType.TEXT, "How far is your nearest clinic?")],
        status=SurveyStatus.ACTIVE, reward_per_response=Decimal("20"), target_responses=200,
        estimated_minutes=5, published_at=days_ago(25), ends_at=days_ahead(15), share_slug="healthcare-access",
    )

    # ---- Jane's activity (UserMySurveys, UserResponses, Rewards, Activity) ----
    approved = make_response(
        db, shopping, jane, ResponseStatus.APPROVED,
        ["Weekly", ["Amazon", "Myntra"], 4, "Faster delivery in smaller towns.", "Yes"],
        submitted_at=days_ago(1), feedback="Your response was highly detailed. Thank you!",
    )
    make_response(db, tech, jane, ResponseStatus.UNDER_REVIEW,
                  ["4-6", ["Laptop", "Smartwatch"], "Maps"], submitted_at=days_ago(2),
                  feedback="Our team is currently reviewing your response for quality assurance.")
    make_response(db, food, jane, ResponseStatus.IN_PROGRESS, ["Weekly", None])
    make_response(db, lifestyle, jane, ResponseStatus.REJECTED, ["6-8", 3], submitted_at=days_ago(4),
                  feedback="Response flagged as duplicate. You have already completed this survey with a different account.")

    # Wallet: history from UserRewardsScreen, ending on the ₹1,250 balance the screen shows.
    add_transaction(db, jane, TransactionType.BONUS, "1985", "Opening balance (sample data)", days_ago(60))
    add_transaction(db, jane, TransactionType.SURVEY_REWARD, "15", "Reward for Food Survey", days_ago(31))
    redemption = VoucherRedemption(user_id=jane.user_id, voucher_id=amazon.id, code="SAMPLE-AMZN-0001",
                                   created_at=days_ago(38))
    db.add(redemption)
    db.flush()
    add_transaction(db, jane, TransactionType.VOUCHER, "-500", "Redeemed Amazon Voucher", days_ago(38),
                    ("voucher_redemption", redemption.id))
    add_transaction(db, jane, TransactionType.SURVEY_REWARD, "30", "Reward for Tech Survey", days_ago(28))
    withdrawal = Withdrawal(user_id=jane.user_id, amount=Decimal("200"), upi_id="jane@okaxis",
                            status=WithdrawalStatus.PAID, processed_at=days_ago(1), created_at=days_ago(1))
    db.add(withdrawal)
    db.flush()
    add_transaction(db, jane, TransactionType.WITHDRAWAL, "-200", "Withdrawal to UPI", days_ago(1),
                    ("withdrawal", withdrawal.id))
    add_transaction(db, jane, TransactionType.SURVEY_REWARD, "20", "Reward for Shopping Survey", days_ago(0.1),
                    ("response", approved.id))
    # A withdrawal waiting for the admin to pay it.
    pending = Withdrawal(user_id=jane.user_id, amount=Decimal("100"), upi_id="jane@okaxis",
                         status=WithdrawalStatus.REQUESTED, created_at=days_ago(0.05))
    db.add(pending)
    db.flush()
    add_transaction(db, jane, TransactionType.WITHDRAWAL, "-100", "Withdrawal to UPI", days_ago(0.05),
                    ("withdrawal", pending.id))

    # Notifications (UserNotificationsScreen)
    db.add_all([
        Notification(user_id=jane.user_id, type=t, title=title, message=msg, is_read=read, created_at=when)
        for t, title, msg, read, when in [
            (NotificationType.SURVEY, "New Survey Available!",
             "A new Technology survey just went live. Earn ₹30 for 8 minutes.", False, days_ago(0.1)),
            (NotificationType.REWARD, "Reward Credited",
             "₹20 has been added to your wallet for the Shopping Preferences survey.", False, days_ago(0.2)),
            (NotificationType.DEADLINE, "Survey Deadline Reminder",
             'The "Food Habits Survey" you started ends in 24 hours. Complete it now!', False, days_ago(0.5)),
            (NotificationType.VERIFICATION, "Account Verified Successfully",
             "Your profile is now 100% complete and verified.", True, days_ago(2)),
            (NotificationType.COMPLETION, "Survey Completion Confirmed",
             'Your response for the "Tech Usage Trends" survey was successfully submitted.', True, days_ago(2)),
            (NotificationType.ADMIN, "Admin Announcement",
             "BloomSurvey will be undergoing scheduled maintenance on Sunday from 2 AM to 4 AM.", True, days_ago(3)),
        ]
    ])

    # Support tickets (UserHelpSupportScreen)
    db.add_all([
        SupportTicket(user_id=jane.user_id, topic="Payment Issue", message="Reward not credited",
                      status=TicketStatus.RESOLVED, created_at=days_ago(23)),
        SupportTicket(user_id=jane.user_id, topic="Survey Bug", message="Bug in survey layout",
                      status=TicketStatus.PENDING, created_at=days_ago(21)),
    ])


def main() -> int:
    settings = get_settings()
    if settings.is_production:
        print("Refusing to load sample data: ENVIRONMENT is production.")
        return 1

    password = settings.seed_password

    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == MARKER_EMAIL)):
            print("Sample data is already loaded. Nothing to do.")
            return 0
        seed(db, password)
        db.commit()

    print("Sample data loaded.")
    print("Log in as admin@abcfoods.com (maker), jane.doe@example.com (contributor)")
    print("or admin@bloomsurvey.in (admin).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
