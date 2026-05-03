import { Tabs, useRouter } from 'expo-router';
import { View, Text, Platform, TouchableOpacity, Dimensions, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../src/services/supabaseClient';
import * as NavigationBar from 'expo-navigation-bar';

const { width: SW } = Dimensions.get('window');
const BASE_W = 390;
const scale  = (size) => Math.round((SW / BASE_W) * size);
const fs     = (size) => Math.min(scale(size), size * 1.3);
const PLUS_SIZE = scale(58);

function PlusBtn() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const offset = Math.max(insets.bottom, scale(8));
    return (
        <TouchableOpacity
            onPress={() => router.push('/(tabs)/create')}
            style={[s.plusBtn, { marginBottom: offset }]}
            activeOpacity={0.85}
        >
            <Feather name="plus" size={scale(26)} color="#111" />
        </TouchableOpacity>
    );
}

function ChatIcon({ color, unreadCount }) {
    return (
        <View style={s.iconWrap}>
            <Ionicons name="chatbubble-outline" size={scale(22)} color={color} />
            {unreadCount > 0 && (
                <View style={s.badge}>
                    <Text style={s.badgeTxt}>
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                </View>
            )}
        </View>
    );
}

export default function TabLayout() {
    const { user, loading } = useAuth();
    const [unreadCount, setUnreadCount] = useState(0);
    const subRef = useRef(null);
    const insets = useSafeAreaInsets();

    const TAB_CONTENT_H = scale(56);
    const TAB_PB = Platform.OS === 'android'
        ? Math.max(insets.bottom, scale(8))
        : insets.bottom + scale(4);
    const TAB_H = TAB_CONTENT_H + TAB_PB;

    // ✅ Cuando entras a tabs, la barra de abajo se vuelve blanca
    useEffect(() => {
        if (Platform.OS === 'android') {
            NavigationBar.setBackgroundColorAsync('#FFFFFF');
            NavigationBar.setButtonStyleAsync('dark'); // íconos oscuros sobre blanco
        }
        return () => {
            // Al salir de tabs (logout → login), vuelve a negro
            if (Platform.OS === 'android') {
                NavigationBar.setBackgroundColorAsync('#111111');
                NavigationBar.setButtonStyleAsync('light');
            }
        };
    }, []);

    useEffect(() => {
        if (!user) return;
        fetchUnread();
        subscribeUnread();
        return () => { subRef.current?.unsubscribe(); };
    }, [user]);

    const fetchUnread = async () => {
        try {
            const { count, error } = await supabase
                .from('messages')
                .select('*', { count: 'exact', head: true })
                .eq('receiver_id', user.id)
                .eq('read', false)
                .eq('deleted', false);
            if (!error) setUnreadCount(count || 0);
        } catch (e) {
            console.log('TabLayout unread error:', e.message);
        }
    };

    const subscribeUnread = () => {
        subRef.current = supabase
            .channel('tab-unread-messages')
            .on('postgres_changes', {
                event:  '*',
                schema: 'public',
                table:  'messages',
                filter: `receiver_id=eq.${user.id}`,
            }, () => { fetchUnread(); })
            .subscribe();
    };

    if (loading || !user) return null;

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor:   '#F5C842',
                tabBarInactiveTintColor: '#888',
                tabBarStyle: {
                    backgroundColor: '#FFF',
                    borderTopWidth:  0,
                    height:          TAB_H,
                    paddingBottom:   TAB_PB,
                    paddingTop:      scale(6),
                    shadowColor:     '#000',
                    shadowOffset:    { width: 0, height: -2 },
                    shadowOpacity:   0.06,
                    shadowRadius:    8,
                    elevation:       12,
                },
                tabBarLabelStyle: {
                    fontSize:   fs(11),
                    fontWeight: '600',
                    marginTop:  scale(2),
                },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Inicio',
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="home-outline" size={scale(22)} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="conversations"
                options={{
                    title: 'Chats',
                    tabBarIcon: ({ color }) => (
                        <ChatIcon color={color} unreadCount={unreadCount} />
                    ),
                }}
            />
            <Tabs.Screen
                name="create"
                options={{
                    title: '',
                    tabBarIcon: () => <PlusBtn />,
                    tabBarLabel: () => null,
                }}
            />
            <Tabs.Screen
                name="purchases"
                options={{
                    title: 'Compras',
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="bag-handle-outline" size={scale(22)} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="mylistings"
                options={{
                    title: 'Ventas',
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="cube-outline" size={scale(22)} color={color} />
                    ),
                }}
            />
        </Tabs>
    );
}

const s = StyleSheet.create({
    plusBtn: {
        width:           PLUS_SIZE,
        height:          PLUS_SIZE,
        borderRadius:    PLUS_SIZE / 2,
        backgroundColor: '#F5C842',
        justifyContent:  'center',
        alignItems:      'center',
        shadowColor:     '#000',
        shadowOffset:    { width: 0, height: 4 },
        shadowOpacity:   0.15,
        shadowRadius:    6,
        elevation:       6,
    },
    iconWrap: {
        width:  scale(26),
        height: scale(26),
        justifyContent: 'center',
        alignItems:     'center',
    },
    badge: {
        position:          'absolute',
        top:               -scale(4),
        right:             -scale(8),
        backgroundColor:   '#EF4444',
        borderRadius:      scale(10),
        minWidth:          scale(16),
        height:            scale(16),
        justifyContent:    'center',
        alignItems:        'center',
        paddingHorizontal: scale(3),
        borderWidth:       1.5,
        borderColor:       '#fff',
    },
    badgeTxt: {
        color:      '#fff',
        fontSize:   fs(8),
        fontWeight: '800',
        lineHeight: fs(11),
    },
});