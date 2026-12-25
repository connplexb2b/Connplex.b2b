"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";

const SELECT_ARROW_STYLE = {
  backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23c19b62' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 16px center",
  backgroundSize: "14px",
} as const;

const INPUT_CLASS =
  "w-full bg-transparent border border-white/20 px-4 py-3 text-white placeholder:text-white/55 rounded text-sm transition-all focus:outline-none focus:border-[#c19b62] min-h-[46px]";

const SELECT_CLASS =
  "w-full bg-black/90 border border-white/20 px-4 py-3 pr-10 text-white rounded text-sm transition-all focus:outline-none focus:border-[#c19b62] min-h-[46px] appearance-none cursor-pointer";

export function InquiryPopup() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [hasDismissed, setHasDismissed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const isContactPage =
      pathname === "/contact" || pathname === "/gameplex/contact";
    if (hasDismissed || isContactPage) return;

    const timer = window.setTimeout(() => {
      setIsOpen(true);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [hasDismissed, pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setHasDismissed(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
    setHasDismissed(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const fullName = String(formData.get("fullName") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const city = String(formData.get("city") || "").trim();
    const state = String(formData.get("state") || "").trim();
    const preferredCity = String(formData.get("preferredCity") || "").trim();
    const timeframe = String(formData.get("timeframe") || "").trim();
    const message = String(formData.get("message") || "").trim();

    const nameParts = fullName.split(/\s+/).filter(Boolean);
    const firstName = nameParts.length > 1 ? nameParts[0] : fullName;
    const lastName =
      nameParts.length > 1 ? nameParts.slice(1).join(" ") : "Inquiry";

    const fullDescription = [
      "GamePlex Website Popup Enquiry:",
      `- City: ${city}`,
      `- State: ${state}`,
      `- Preferred City for GamePlex: ${preferredCity || "N/A"}`,
      `- Timeframe: ${timeframe || "N/A"}`,
      message ? `- Message: ${message}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    // 1. Submit to Zoho CRM Web-to-Lead Form (Form Script: 329426000040802803)
    const zohoTask = (async () => {
      const zohoParams = new URLSearchParams();
      zohoParams.append(
        "xnQsjsdp",
        "e6484380607a6af5e737cc3f329788ba00f6313dcb437cfb3218c3bcc7350f52"
      );
      zohoParams.append("zc_gad", "");
      zohoParams.append(
        "xmIwtLD",
        "deef3959632c6476bdedad1c96ee950c771dd28b2ee62854d3168cc2bf3408ff82bff8df7d684a2e6609fc68679b40be"
      );
      zohoParams.append("actionType", "TGVhZHM=");
      zohoParams.append("returnURL", "null");

      zohoParams.append("First Name", firstName);
      zohoParams.append("Last Name", lastName);
      if (email) zohoParams.append("Email", email);
      zohoParams.append("Phone", phone);
      zohoParams.append("Company", fullName || "GamePlex Inquiry");

      // Exact custom mappings registered on GamePlex Web-to-Lead form (329426000040802803)
      zohoParams.append("LEADCF130", city);
      zohoParams.append("LEADCF151", state);
      zohoParams.append("LEADCF126", "B2B GamePlex");
      zohoParams.append("Lead Source", "Gameplex Website Leads");
      zohoParams.append("Description", fullDescription);
      zohoParams.append("aG9uZXlwb3Q", "");
      zohoParams.append("wFaTrisJS", "true");

      await fetch("https://crm.zoho.in/crm/WebToLeadForm", {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: zohoParams.toString(),
      });
    })();

    // 2. Submit to MongoDB (contactmessages collection)
    const dbTask = (async () => {
      const response = await fetch("/api/forms/contact-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          city,
          state,
          preferredCity,
          timeframe,
          message: fullDescription,
          company: "GamePlex Inquiry",
          businessType: "B2B GamePlex",
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.message || "Failed to save enquiry to database.");
      }
      return response.json();
    })();

    const [zohoResult, dbResult] = await Promise.allSettled([zohoTask, dbTask]);

    if (zohoResult.status === "rejected") {
      console.error("Zoho CRM GamePlex popup dispatch error:", zohoResult.reason);
    }

    if (dbResult.status === "rejected") {
      console.error("Failed to submit popup inquiry to MongoDB:", dbResult.reason);
      if (zohoResult.status === "rejected") {
        const errMsg = "Could not submit your enquiry right now. Please try again.";
        setSubmitError(errMsg);
        toast.error(errMsg);
        setIsSubmitting(false);
        return;
      }
    }

    setIsSubmitting(false);
    setIsSubmitted(true);
    form.reset();
    toast.success(
      `Thanks ${firstName || "there"}! Our expansion team will reach out shortly.`
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameplex-popup-title"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-[760px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[#c19b62]/30 bg-[#050505] p-6 sm:p-8 shadow-[0_0_60px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close enquiry form"
          className="absolute right-4 top-4 rounded-full p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X size={20} />
        </button>

        <div className="mb-6 flex items-center gap-4 pr-8">
          <img
            src="/assets/gameplex/gameplex-logo.png"
            alt="GamePlex by Connplex"
            className="h-14 w-auto object-contain shrink-0"
          />
          <div>
            <p className="eyebrow m-0 text-[0.65rem]">Franchise Enquiry</p>
            <h2
              id="gameplex-popup-title"
              className="mt-1 text-xl sm:text-2xl font-bold text-white font-sora"
            >
              Start Your <span className="text-gold-gradient">GamePlex</span>{" "}
              Journey
            </h2>
          </div>
        </div>

        {isSubmitted ? (
          <div className="py-10 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#c19b62]/40 bg-[#c19b62]/15 text-[#c19b62]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-7 w-7"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-[#c19b62] font-outfit mb-3">
              SUCCESSFULLY SUBMITTED!
            </h3>
            <p className="mx-auto mb-7 max-w-md text-sm leading-relaxed text-white/75">
              Thank you for your interest in GamePlex. Our expansion team will
              review your details and contact you shortly.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsSubmitted(false)}
                className="w-full sm:w-auto rounded border border-[#c19b62] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#c19b62] transition-colors hover:bg-[#c19b62]/10 cursor-pointer"
              >
                Send another enquiry
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full sm:w-auto rounded bg-[#c19b62] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black transition-colors hover:bg-[#a88554] cursor-pointer"
              >
                Explore Website
              </button>
            </div>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <input
              name="fullName"
              type="text"
              className={INPUT_CLASS}
              placeholder="Full Name"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                name="email"
                type="email"
                className={INPUT_CLASS}
                placeholder="Email Address"
                required
              />
              <input
                name="phone"
                type="tel"
                className={INPUT_CLASS}
                placeholder="Phone Number"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                name="city"
                type="text"
                className={INPUT_CLASS}
                placeholder="City"
                required
              />
              <input
                name="state"
                type="text"
                className={INPUT_CLASS}
                placeholder="State"
                required
              />
            </div>

            <input
              name="preferredCity"
              type="text"
              className={INPUT_CLASS}
              placeholder="Which city do you prefer for GamePlex?"
              required
            />

            <div className="relative">
              <select
                name="timeframe"
                className={SELECT_CLASS}
                required
                defaultValue=""
                style={SELECT_ARROW_STYLE}
              >
                <option value="" disabled className="bg-[#111] text-white">
                  How soon do you plan to start this investment?
                </option>
                <option value="immediately" className="bg-[#111] text-white">
                  Immediately
                </option>
                <option value="1-month" className="bg-[#111] text-white">
                  1 month
                </option>
                <option value="1-3-months" className="bg-[#111] text-white">
                  1-3 months
                </option>
                <option value="3plus-months" className="bg-[#111] text-white">
                  3+ months
                </option>
              </select>
            </div>

            <textarea
              name="message"
              className="w-full bg-transparent border border-white/20 px-4 py-3 text-white placeholder:text-white/55 rounded text-sm transition-all focus:outline-none focus:border-[#c19b62] min-h-[100px] resize-none"
              placeholder="Message"
              rows={3}
            />

            {submitError && (
              <p className="text-xs font-semibold text-[#ff5252] m-0">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-10 py-3.5 bg-[#c19b62] hover:bg-[#a88554] text-black font-outfit text-xs font-bold tracking-widest rounded transition-all duration-300 hover:shadow-[0_5px_15px_rgba(193,155,98,0.3)] min-h-[48px] w-full sm:w-auto cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                "SUBMITTING..."
              ) : (
                <>
                  SUBMIT ENQUIRY <span>→</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
