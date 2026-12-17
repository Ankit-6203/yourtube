
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Settings() {
  const navigate = useNavigate();

  const [theme, setTheme] = useState(
    localStorage.getItem("theme") || "light"
  );

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
    }
  }, [navigate]);

  const changeTheme = (selectedTheme) => {
    setTheme(selectedTheme);
    localStorage.setItem("theme", selectedTheme);

    document.documentElement.classList.toggle(
      "dark",
      selectedTheme === "dark"
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 p-6 md:p-10">
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 p-8 rounded-2xl shadow">

        <h1 className="text-3xl font-bold text-blue-600">
          Settings
        </h1>

        <p className="text-slate-500 dark:text-slate-300 mt-2">
          Customize your Yourtube experience.
        </p>

        <div className="mt-8">
          <h2 className="text-xl font-semibold dark:text-white">
            Appearance
          </h2>

          <p className="text-slate-500 dark:text-slate-400 mt-2">
            Choose your preferred website theme.
          </p>

          <div className="flex gap-4 mt-5">
            <button
              onClick={() => changeTheme("light")}
              className={`px-6 py-3 rounded-lg border ${
                theme === "light"
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-800 dark:text-white"
              }`}
            >
              ☀️ Light
            </button>

            <button
              onClick={() => changeTheme("dark")}
              className={`px-6 py-3 rounded-lg border ${
                theme === "dark"
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-800 dark:text-white"
              }`}
            >
              🌙 Dark
            </button>
          </div>
        </div>

        <div className="mt-10">
          <h2 className="text-xl font-semibold dark:text-white">
            Account
          </h2>

          <button
            onClick={() => navigate("/profile")}
            className="mt-4 text-blue-600"
          >
            Edit Profile →
          </button>
        </div>

        <button
          onClick={() => navigate("/dashboard")}
          className="mt-10 block text-blue-600"
        >
          Back to Dashboard
        </button>

      </div>
    </div>
  );
}

export default Settings;
