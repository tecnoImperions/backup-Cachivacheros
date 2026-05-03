import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { AppProvider } from '../src/context/AppContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as NavigationBar from 'expo-navigation-bar';
import { Platform, View, ActivityIndicator } from 'react-native';

function RootNavigator() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const segments = useSegments();

    useEffect(() => {
        if (loading) return;
        const inAuth = segments[0] === 'login' || segments[0] === 'register';
        if (!user && !inAuth) {
            router.replace('/login');
        } else if (user && inAuth) {
            router.replace('/(tabs)');
        }
    }, [user, loading]);

    if (loading) {
        return (
            <View style={{ flex: 1, backgroundColor: '#1A2B4B', justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator color="#F5C518" size="large" />
            </View>
        );
    }

    return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
    useEffect(() => {
        if (Platform.OS === 'android') {
            // Barra de abajo (gestos/botones) — oscura para pantallas de auth
            NavigationBar.setBackgroundColorAsync('#111111');
            NavigationBar.setButtonStyleAsync('light');
        }
    }, []);

    return (
        <SafeAreaProvider>
            <AuthProvider>
                <AppProvider>
                    {/* Status bar arriba — azul marino del splash, iconos claros */}
                    <StatusBar style="light" backgroundColor="#1A2B4B" translucent={false} />
                    <RootNavigator />
                </AppProvider>
            </AuthProvider>
        </SafeAreaProvider>
    );
}