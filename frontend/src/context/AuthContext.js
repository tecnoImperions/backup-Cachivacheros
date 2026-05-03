import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser]       = useState(null);
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const isMounted = useRef(true);

    useEffect(() => {
        isMounted.current = true;

        // ✅ El listener es la ÚNICA fuente de verdad
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                if (!isMounted.current) return;

                const currentUser = session?.user ?? null;
                setUser(currentUser);

                if (currentUser) {
                    await fetchProfile(currentUser.id);
                } else {
                    setProfile(null);
                    setLoading(false);
                }
            }
        );

        // ✅ Sesión inicial — solo dispara el listener si hay sesión guardada
        supabase.auth.getSession().then(({ data: { session } }) => {
            // Si no hay sesión, el listener no disparó → apagamos el loading manualmente
            if (!session) {
                setLoading(false);
            }
            // Si hay sesión, onAuthStateChange ya disparó y manejó todo
        });

        return () => {
            isMounted.current = false;
            subscription.unsubscribe();
        };
    }, []);

    const fetchProfile = async (userId) => {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single();

            if (error && error.code !== 'PGRST116') throw error;

            if (isMounted.current) setProfile(data ?? null);
        } catch (error) {
            console.log('Error cargando profile:', error.message);
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    // ✅ login: SOLO llama a Supabase, NO hace setState
    // El onAuthStateChange se encarga de todo
    const login = async (email, password) => {
        setLoading(true);
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
            setLoading(false);
            throw error;
        }
        // ✅ No hacer nada más — el listener ya actualizará user y profile
        return data.user;
    };

    // ✅ register: igual, solo Supabase
    const register = async (name, email, password) => {
        setLoading(true);
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { name } },
        });

        if (error) {
            setLoading(false);
            throw error;
        }

        if (data.user) {
            await supabase
                .from('profiles')
                .upsert({ id: data.user.id, email, name }, { onConflict: 'id' });
        }

        return data.user;
    };

    // ✅ logout: SOLO llama a Supabase, NO hace setState
    const logout = async () => {
        setLoading(true);
        const { error } = await supabase.auth.signOut();
        if (error) {
            setLoading(false);
            throw error;
        }
        // ✅ El listener limpiará user y profile automáticamente
    };

    const updateProfile = async (updates) => {
        const { data, error } = await supabase
            .from('profiles')
            .update({ ...updates, updated_at: new Date().toISOString() })
            .eq('id', user.id)
            .select()
            .single();

        if (error) throw error;

        setProfile(data);
        return data;
    };

    return (
        <AuthContext.Provider value={{
            user,
            profile,
            loading,
            login,
            register,
            logout,
            updateProfile,
            fetchProfile,
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);