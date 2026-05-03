// src/context/AppContext.js — versión corregida
// @ts-nocheck
import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@cachi_prefs';

const DEFAULT_PREFS = {
    darkMode: false,
    fontSize: 15,
    notifs: true,
};

const LIGHT = {
    bg:           '#F0F4F8',
    surface:      '#FFFFFF',
    surfaceAlt:   '#F8FAFC',
    primary:      '#2563EB',
    primaryDim:   '#DBEAFE',
    dark:         '#0F172A',
    mid:          '#475569',
    muted:        '#94A3B8',
    border:       '#E2E8F0',
    divider:      '#F1F5F9',
    red:          '#DC2626',
    redBg:        '#FEF2F2',
    redBorder:    '#FCA5A5',
    green:        '#16A34A',
    greenBg:      '#DCFCE7',
    amber:        '#D97706',
    amberBg:      '#FEF3C7',
    hero:         '#0F172A',
    heroAccent:   '#1E3A5F',
    star:         '#FBBF24',
    card:         '#FFFFFF',
    inputBg:      '#F0F4F8',
    statusBar:    'dark-content',
    tabBar:       '#FFFFFF',
    tabBarBorder: '#E2E8F0',
};

const DARK = {
    bg:           '#0F172A',
    surface:      '#1E293B',
    surfaceAlt:   '#162032',
    primary:      '#3B82F6',
    primaryDim:   '#1E3A5F',
    dark:         '#F1F5F9',
    mid:          '#CBD5E1',
    muted:        '#64748B',
    border:       '#334155',
    divider:      '#1E293B',
    red:          '#F87171',
    redBg:        '#2D1515',
    redBorder:    '#7F1D1D',
    green:        '#4ADE80',
    greenBg:      '#14532D',
    amber:        '#FCD34D',
    amberBg:      '#451A03',
    hero:         '#0F172A',
    heroAccent:   '#1E3A5F',
    star:         '#FBBF24',
    card:         '#1E293B',
    inputBg:      '#0F172A',
    statusBar:    'light-content',
    tabBar:       '#1E293B',
    tabBarBorder: '#334155',
};

export const FONT_SIZES = [
    { label: 'Pequeño',    value: 13 },
    { label: 'Normal',     value: 15 },
    { label: 'Grande',     value: 17 },
    { label: 'Muy grande', value: 20 },
];

const AppContext = createContext(null);

export function AppProvider({ children }) {
    const [prefs,  setPrefs]  = useState(DEFAULT_PREFS);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        AsyncStorage.getItem(STORAGE_KEY)
            .then(raw => {
                if (raw) {
                    try {
                        const saved = JSON.parse(raw);
                        setPrefs(prev => ({ ...prev, ...saved }));
                    } catch { /* prefs corruptas, usar default */ }
                }
            })
            .catch(() => {})
            .finally(() => setLoaded(true));
    }, []);

    const updatePref = (key, val) => {
        setPrefs(prev => {
            const next = { ...prev, [key]: val };
            AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
            return next;
        });
    };

    const C  = prefs.darkMode ? DARK : LIGHT;
    const fs = (base) => Math.round(base * (prefs.fontSize / 15));

    const value = useMemo(() => ({
        darkMode:    prefs.darkMode,
        fontSize:    prefs.fontSize,
        notifs:      prefs.notifs,
        setDarkMode: (v) => updatePref('darkMode', v),
        setFontSize: (v) => updatePref('fontSize', v),
        setNotifs:   (v) => updatePref('notifs', v),
        C,
        fs,
        loaded,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [prefs, loaded]);

    // NO renderizar children hasta que las prefs estén listas
    // Esto evita flashes y posibles errores de contexto vacío
    if (!loaded) return null;

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    );
}

export function useAppContext() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error('useAppContext debe usarse dentro de AppProvider');
    return ctx;
}

export default AppContext;