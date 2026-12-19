import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1",
    withCredentials: true
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error) => {
    failedQueue.forEach(({ resolve, reject }) => {
        if (error) reject(error);
        else resolve();
    });
    failedQueue = [];
};

const SKIP_REFRESH_PATHS = [
    "/auth/login",
    "/auth/signup",
    "/auth/verify-otp",
    "/auth/resend-otp",
    "/auth/refresh-token",
    "/auth/forgot-password",
    "/auth/reset-password"
];

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const url = originalRequest?.url || "";
        const shouldSkip = SKIP_REFRESH_PATHS.some((path) => url.includes(path));

        if (error.response?.status === 401 && !originalRequest._retry && !shouldSkip) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then(() => api(originalRequest))
                    .catch((err) => Promise.reject(err));
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                await api.post("/auth/refresh-token");
                processQueue(null);
                return api(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError);
                const publicPaths = ["/", "/login", "/signup", "/verify-otp", "/forgot-password"];
                if (
                    !publicPaths.includes(window.location.pathname) &&
                    !window.location.pathname.startsWith("/reset-password")
                ) {
                    window.location.href = "/login";
                }
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

export default api;
