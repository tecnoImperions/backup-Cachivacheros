// src/navigation/AppNavigator.js
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

// Auth
import LoginScreen    from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';

// Listings
import ListingsScreen      from '../screens/listings/ListingsScreen';
import ListingDetailScreen from '../screens/listings/ListingDetailScreen';
import CreateListingScreen from '../screens/listings/CreateListingScreen';
import EditListingScreen   from '../screens/listings/EditListingScreen';
import MyListingsScreen    from '../screens/listings/MyListingsScreen';

// Chat
import ChatScreen          from '../screens/chat/ChatScreen';
import ConversationsScreen from '../screens/chat/ConversationsScreen';

// Orders
import MyPurchasesScreen from '../screens/orders/MyPurchasesScreen';

// Profile
import ProfileScreen       from '../screens/profile/ProfileScreen';
import SellerProfileScreen from '../screens/profile/SellerProfileScreen';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

const C = {
    primary:  '#1D3557',
    accent:   '#F4A261',
    bg:       '#FFFFFF',
    inactive: '#B0B8C1',
    border:   '#F0F0F0',
};

// ─── Tab Icon ─────────────────────────────────────────────────────────────────
const TabIcon = ({ name, focused }) => (
    <View style={[ts.wrap, focused && ts.wrapActive]}>
        <Ionicons
            name={focused ? name : `${name}-outline`}
            size={22}
            color={focused ? C.accent : C.inactive}
        />
        {focused && <View style={ts.dot} />}
    </View>
);

const ts = StyleSheet.create({
    wrap:       { alignItems: 'center', justifyContent: 'center', paddingTop: 6, width: 44 },
    wrapActive: {},
    dot:        { position: 'absolute', bottom: -4, width: 4, height: 4, borderRadius: 2, backgroundColor: C.accent },
});

// ─── Tabs ─────────────────────────────────────────────────────────────────────
const MainTabs = () => (
    <Tab.Navigator
        screenOptions={{
            headerShown:             false,
            tabBarActiveTintColor:   C.accent,
            tabBarInactiveTintColor: C.inactive,
            tabBarLabelStyle: {
                fontSize: 10, fontWeight: '600', letterSpacing: 0.3,
                marginTop: 2, marginBottom: Platform.OS === 'ios' ? 0 : 6,
            },
            tabBarStyle: {
                backgroundColor: C.bg,
                borderTopWidth:  1,
                borderTopColor:  C.border,
                height:          Platform.OS === 'ios' ? 82 : 68,
                paddingTop:      8,
                paddingBottom:   Platform.OS === 'ios' ? 24 : 10,
                elevation:       12,
                shadowColor:     '#000',
                shadowOffset:    { width: 0, height: -3 },
                shadowOpacity:   0.06,
                shadowRadius:    12,
            },
        }}
    >
        <Tab.Screen
            name="Inicio"
            component={ListingsScreen}
            options={{ tabBarIcon: ({ focused }) => <TabIcon name="storefront" focused={focused} /> }}
        />
        <Tab.Screen
            name="Publicar"
            component={CreateListingScreen}
            options={{
                tabBarIcon: () => (
                    <View style={ps.wrap}>
                        <Ionicons name="add" size={26} color="#fff" />
                    </View>
                ),
                tabBarLabelStyle: { fontSize: 10, fontWeight: '700', color: C.accent, marginTop: 6 },
            }}
        />
        <Tab.Screen
            name="Chats"
            component={ConversationsScreen}
            options={{ tabBarIcon: ({ focused }) => <TabIcon name="chatbubbles" focused={focused} /> }}
        />
        <Tab.Screen
            name="MisCompras"
            component={MyPurchasesScreen}
            options={{
                tabBarLabel: 'Compras',
                tabBarIcon: ({ focused }) => <TabIcon name="bag" focused={focused} />,
            }}
        />
        <Tab.Screen
            name="MisVentas"
            component={MyListingsScreen}
            options={{
                tabBarLabel: 'Ventas',
                tabBarIcon: ({ focused }) => <TabIcon name="cube" focused={focused} />,
            }}
        />
    </Tab.Navigator>
);

const ps = StyleSheet.create({
    wrap: {
        width: 48, height: 48, borderRadius: 16,
        backgroundColor: C.accent,
        justifyContent: 'center', alignItems: 'center',
        marginTop: -16, elevation: 6,
        shadowColor: C.accent,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.45, shadowRadius: 10,
    },
});

// ─── Auth Stack ───────────────────────────────────────────────────────────────
const AuthStack = () => (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="Login"    component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ animation: 'slide_from_right' }} />
    </Stack.Navigator>
);

// ─── App Stack ────────────────────────────────────────────────────────────────
// IMPORTANTE: los nombres aquí deben coincidir EXACTAMENTE con los que
// usa navigation.navigate() en cada Screen.
const AppStack = () => (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Main" component={MainTabs} />

        {/* Usado por: MyListingsScreen, ListingsScreen, cualquier "ver producto" */}
        <Stack.Screen
            name="ListingDetailScreen"
            component={ListingDetailScreen}
            options={{ animation: 'slide_from_right' }}
        />

        {/* Usado por: MyListingsScreen botón Editar */}
        <Stack.Screen
            name="EditListingScreen"
            component={EditListingScreen}
            options={{ animation: 'slide_from_right' }}
        />

        {/* Usado por: MyListingsScreen botón + Nueva */}
        <Stack.Screen
            name="CreateListingScreen"
            component={CreateListingScreen}
            options={{ animation: 'slide_from_right' }}
        />

        {/* Usado por: MyPurchasesScreen, ListingDetailScreen */}
        <Stack.Screen
            name="ChatScreen"
            component={ChatScreen}
            options={{ animation: 'slide_from_right' }}
        />

        {/* Usado por: MyPurchasesScreen, ListingDetailScreen */}
        <Stack.Screen
            name="SellerProfileScreen"
            component={SellerProfileScreen}
            options={{ animation: 'slide_from_right' }}
        />

        {/* Perfil propio */}
        <Stack.Screen
            name="ProfileScreen"
            component={ProfileScreen}
            options={{ animation: 'slide_from_bottom' }}
        />
    </Stack.Navigator>
);

// ─── Root ─────────────────────────────────────────────────────────────────────
const AppNavigator = () => {
    const { user, loading } = useAuth();
    if (loading) return null;
    return (
        <NavigationContainer>
            {user ? <AppStack /> : <AuthStack />}
        </NavigationContainer>
    );
};

export default AppNavigator;