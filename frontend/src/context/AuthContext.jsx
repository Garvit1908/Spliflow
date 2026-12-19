import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        try {
            const { data } = await api.get("/auth/me");
            setUser(data.user);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshUser();
    }, [refreshUser]);

    const signup = async (payload) => {
        const { data } = await api.post("/auth/signup", payload);
        return data;
    };

    const verifyOtp = async (payload) => {
        const { data } = await api.post("/auth/verify-otp", payload);
        setUser(data.user);
        return data;
    };

    const resendOtp = async (email) => {
        const { data } = await api.post("/auth/resend-otp", { email });
        return data;
    };

    const login = async (payload) => {
        const { data } = await api.post("/auth/login", payload);
        setUser(data.user);
        return data;
    };

    const logout = async () => {
        try {
            await api.post("/auth/logout");
        } finally {
            setUser(null);
        }
    };

    const updatePreferences = async (payload) => {
        const { data } = await api.patch("/auth/preferences", payload);
        setUser(data.user);
        return data;
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                signup,
                verifyOtp,
                resendOtp,
                login,
                logout,
                updatePreferences,
                refreshUser
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
