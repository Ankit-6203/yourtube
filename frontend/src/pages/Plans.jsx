import { useEffect, useState } from "react";
import api from "../services/api";

const RAZORPAY_SCRIPT =
  "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      `script[src="${RAZORPAY_SCRIPT}"]`
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(true), {
        once: true
      });

      existingScript.addEventListener(
        "error",
        () => reject(new Error("Unable to load Razorpay Checkout.")),
        { once: true }
      );

      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT;
    script.async = true;

    script.onload = () => resolve(true);
    script.onerror = () =>
      reject(new Error("Unable to load Razorpay Checkout."));

    document.body.appendChild(script);
  });
}

function getLoggedInUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function Plans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingPlanId, setProcessingPlanId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await api.get("/plans");
        setPlans(response.data.plans || []);
      } catch (err) {
        console.error("Plans error:", err);
        setError("Unable to load subscription plans.");
      } finally {
        setLoading(false);
      }
    };

    fetchPlans();
  }, []);

  const handlePurchase = async (plan) => {
    if (processingPlanId !== null) return;

    setError("");
    setMessage("");

    const token = localStorage.getItem("token");

    if (!token) {
      setError("Please log in before purchasing a subscription.");
      return;
    }

    if (Number(plan.price) <= 0) {
      setMessage("You are viewing the Free Basic Plan.");
      return;
    }

    setProcessingPlanId(plan.id);

    try {
      // Load Checkout before creating an order.
      await loadRazorpayScript();

      // Backend calculates the amount using the database plan.
      const orderResponse = await api.post("/payments/create-order", {
        planId: plan.id
      });

      const {
        order,
        keyId
      } = orderResponse.data;

      if (!order?.id || !keyId) {
        throw new Error("Unable to initialize payment.");
      }

      const user = getLoggedInUser();

      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "YourTube",
        description: `${plan.name} Subscription`,
        order_id: order.id,

        prefill: {
          name: user?.username || "",
          email: user?.email || ""
        },

        theme: {
          color: "#e11d48"
        },

        handler: async (paymentResponse) => {
          try {
            const verificationResponse = await api.post(
              "/payments/verify",
              paymentResponse
            );

            setMessage(
              verificationResponse.data.message ||
              "Payment verified and subscription activated."
            );
          } catch (verificationError) {
            console.error(
              "Payment verification error:",
              verificationError
            );

            setError(
              verificationError.response?.data?.message ||
              "Payment received, but verification is pending. Please contact support if your subscription is not activated."
            );
          } finally {
            setProcessingPlanId(null);
          }
        },

        modal: {
          ondismiss: () => {
            setProcessingPlanId(null);
          }
        }
      };

      const checkout = new window.Razorpay(options);

      checkout.on("payment.failed", (response) => {
        console.error("Razorpay payment failed:", response.error);

        setError(
          response.error?.description ||
          "Payment failed. Please try again."
        );

        setProcessingPlanId(null);
      });

      checkout.open();

    } catch (err) {
      console.error("Payment initialization error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to start payment. Please try again."
      );

      setProcessingPlanId(null);
    }
  };

  if (loading) return <div className="plans-page plans-state"><p>Loading membership plans...</p></div>;

  if (error && plans.length === 0) {
    return <div className="plans-page plans-state"><p role="alert">{error}</p></div>;
  }

  return (
    <div className="plans-page">
      <span className="plans-eyebrow">YOUR MEMBERSHIP</span>
      <h1>Choose YourTube Plan</h1>

      <p>Choose a plan that fits your viewing experience.</p>

      {error && (
        <p role="alert" style={{ color: "red", margin: "15px 0" }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: "green", margin: "15px 0" }}>
          {message}
        </p>
      )}

      <div className="plans-container">
        {plans.map((plan) => {
          const isFree = Number(plan.price) === 0;
          const isProcessing = processingPlanId === plan.id;

          return (
            <div className={`plan-card ${isFree ? "plan-card-free" : "plan-card-premium"}`} key={plan.id}>
              <h2>{plan.name}</h2>

              <h3>
                ₹{Number(plan.price).toFixed(2)}
              </h3>

              <p>{plan.description}</p>

              <p>
                {Number(plan.duration_days) === 0
                  ? "Unlimited duration"
                  : `${plan.duration_days} days`}
              </p>

              <button
                type="button"
                disabled={processingPlanId !== null || isFree}
                onClick={() => handlePurchase(plan)}
              >
                {isProcessing
                  ? "Processing..."
                  : isFree
                    ? "Current Basic Plan"
                    : "Choose Plan"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default Plans;
