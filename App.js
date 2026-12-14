import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { setUnauthorizedHandler } from './src/api/client';
import { getToken, getUser, homeRouteFor } from './src/api/session';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// --- Auth & Landing Screens ---
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import HomeScreen from './src/screens/HomeScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import AdminWithdrawalsScreen from './src/screens/admin/AdminWithdrawalsScreen';

// --- Company Screens ---
import DashboardScreen from './src/screens/company/DashboardScreen';
import CreateSurveyScreen from './src/screens/company/CreateSurveyScreen';
import MySurveysScreen from './src/screens/company/MySurveysScreen';
import DraftSurveysScreen from './src/screens/company/DraftSurveysScreen';
import PublishedSurveysScreen from './src/screens/company/PublishedSurveysScreen';
import ResponsesScreen from './src/screens/company/ResponsesScreen';
import AnalyticsScreen from './src/screens/company/AnalyticsScreen';
import SettingsScreen from './src/screens/company/SettingsScreen';
import HelpSupportScreen from './src/screens/company/HelpSupportScreen';
import CompanyProfileScreen from './src/screens/company/CompanyProfileScreen';

// --- User Screens ---
import UserDashboardScreen from './src/screens/user/UserDashboardScreen';
import DiscoverSurveysScreen from './src/screens/user/DiscoverSurveysScreen';
import UserMySurveysScreen from './src/screens/user/UserMySurveysScreen';
import SurveyQuestionsScreen from './src/screens/user/SurveyQuestionsScreen';
import UserRewardsScreen from './src/screens/user/UserRewardsScreen';
import UserProfileScreen from './src/screens/user/UserProfileScreen';
import UserResponsesScreen from './src/screens/user/UserResponsesScreen';
import UserNotificationsScreen from './src/screens/user/UserNotificationsScreen';


import MyActivityScreen from './src/screens/user/MyActivityScreen';
import UserHelpSupportScreen from './src/screens/user/UserHelpSupportScreen';
import SurveyParticipationScreen from './src/screens/user/SurveyParticipationScreen';

import UserSettingsScreen from './src/screens/user/UserSettingsScreen';

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();

function resetTo(name) {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name }] });
  }
}

export default function App() {
  // When the server says the login has expired, go back to the Login screen.
  useEffect(() => {
    setUnauthorizedHandler(() => resetTo('Login'));
  }, []);

  // Already logged in from a previous launch? Skip straight to the right dashboard.
  const handleReady = async () => {
    const [token, user] = await Promise.all([getToken(), getUser()]);
    if (token && user) resetTo(homeRouteFor(user.role));
  };

  return (
    <NavigationContainer ref={navigationRef} onReady={handleReady}>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: { backgroundColor: '#A9235C' },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        {/* --- AUTH FLOW --- */}
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ResetPassword"
          component={ResetPasswordScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AdminWithdrawals"
          component={AdminWithdrawalsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ title: 'Register' }}
        />

        {/* --- COMPANY FLOW --- */}
        <Stack.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ title: 'Dashboard' }}
        />
        <Stack.Screen
          name="CreateSurvey"
          component={CreateSurveyScreen}
          options={{ title: 'Create Survey' }}
        />
        <Stack.Screen
          name="MySurveys"
          component={MySurveysScreen}
          options={{ title: 'My Surveys' }}
        />
        <Stack.Screen
          name="DraftSurveys"
          component={DraftSurveysScreen}
          options={{ title: 'Draft Surveys' }}
        />
        <Stack.Screen
          name="PublishedSurveys"
          component={PublishedSurveysScreen}
          options={{ title: 'Published Surveys' }}
        />
        <Stack.Screen
          name="Responses"
          component={ResponsesScreen}
          options={{ title: 'Responses' }}
        />
        <Stack.Screen
          name="Analytics"
          component={AnalyticsScreen}
          options={{ title: 'Analytics' }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ title: 'Settings' }}
        />
        <Stack.Screen
          name="HelpSupport"
          component={HelpSupportScreen}
          options={{ title: 'Help & Support' }}
        />
        <Stack.Screen
          name="CompanyProfile"
          component={CompanyProfileScreen}
          options={{ title: 'Company Profile' }}
        />

        {/* --- USER FLOW (Survey Takers) --- */}
        <Stack.Screen
          name="UserDashboard"
          component={UserDashboardScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="DiscoverSurveys"
          component={DiscoverSurveysScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="UserMySurveys"
          component={UserMySurveysScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="SurveyQuestions" 
          component={SurveyQuestionsScreen} 
          options={{ title: 'Survey', headerStyle: { backgroundColor: '#A9235C' }, headerTintColor: '#FFF' }} 
/>
        <Stack.Screen
          name="MyActivity"
          component={MyActivityScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
  name="UserHelpSupport" 
  component={UserHelpSupportScreen} 
  options={{ headerShown: false }} 
/>
        <Stack.Screen 
  name="UserRewards" 
  component={UserRewardsScreen} 
  options={{ headerShown: false }} 
/>
        <Stack.Screen
          name="UserProfile"
          component={UserProfileScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
        name="UserResponses" 
        component={UserResponsesScreen} 
        options={{ headerShown: false }} 
/>
         <Stack.Screen 
           name="UserNotifications" 
           component={UserNotificationsScreen} 
            options={{ headerShown: false }} 
/>
          <Stack.Screen 
           name="SurveyParticipation" 
           component={SurveyParticipationScreen} 
           options={{  headerShown: false }} 
/>
        <Stack.Screen
          name="UserSettings"
          component={UserSettingsScreen}
          options={{ headerShown: false }}
        />
       </Stack.Navigator>
    </NavigationContainer>
  );
}