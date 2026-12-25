
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:5001/api"
});

// Automatically attach login token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const deviceToken = localStorage.getItem("yourtube_device_token");

    if (deviceToken) {
      config.headers["X-Device-Token"] = deviceToken;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;
