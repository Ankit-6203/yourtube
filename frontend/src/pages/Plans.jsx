
import { useEffect, useState } from "react";
import api from "../services/api";

function Plans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  if (loading) return <p>Loading plans...</p>;
  if (error) return <p>{error}</p>;

  return (
    <div className="plans-page">
      <h1>Choose YourTube Plan</h1>
      <p>Choose a plan that fits your viewing experience.</p>

      <div className="plans-container">
        {plans.map((plan) => (
          <div className="plan-card" key={plan.id}>
            <h2>{plan.name}</h2>

            <h3>
              ₹{Number(plan.price).toFixed(2)}
            </h3>

            <p>{plan.description}</p>

            <p>
              {plan.duration_days === 0
                ? "Unlimited duration"
                : `${plan.duration_days} days`}
            </p>

            <button type="button">
              {plan.name === "Free" ? "Current Basic Plan" : "Choose Plan"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Plans;
