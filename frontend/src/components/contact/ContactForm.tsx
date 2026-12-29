"use client";

import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { CircleCheck, LoaderCircle, Send } from "lucide-react";
import { contentService } from "@/services";
import { errorMessage } from "@/lib/utils";

export function ContactForm() {
  const [status, setStatus] = useState<{ type: "idle" | "loading" | "done" | "error"; message?: string }>({ type: "idle" });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!form.phone.trim() && !form.email.trim()) return setStatus({ type: "error", message: "Please add a phone number or email so we can reply." });
    setStatus({ type: "loading" });
    try {
      const res = await contentService.sendContactMessage({ name: form.name.trim(), phone: form.phone.trim() || undefined, email: form.email.trim() || undefined, subject: form.subject.trim() || undefined, message: form.message.trim() });
      setStatus({ type: "done", message: res.message });
    } catch (err) {
      setStatus({ type: "error", message: errorMessage(err) });
    }
  };

  if (status.type === "done") {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="card flex flex-col items-center gap-3 p-10 text-center" role="status">
        <span className="grid size-16 place-items-center rounded-full bg-veg/15 text-veg"><CircleCheck className="size-8" /></span>
        <h2 className="text-2xl font-semibold">Message sent</h2>
        <p className="text-muted">{status.message}</p>
      </motion.div>
    );
  }

  return (
    <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
      <h2 className="text-2xl font-semibold sm:col-span-2">Send us a message</h2>
      <div>
        <label className="label" htmlFor="c-name">Your name *</label>
        <input id="c-name" name="name" className="input" required minLength={2} maxLength={60} autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="c-phone">Phone</label>
        <input id="c-phone" name="phone" type="tel" className="input" autoComplete="tel" />
      </div>
      <div>
        <label className="label" htmlFor="c-email">Email</label>
        <input id="c-email" name="email" type="email" className="input" autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="c-subject">Subject</label>
        <input id="c-subject" name="subject" className="input" maxLength={120} placeholder="Bulk order, party order, feedback..." />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="c-message">Message *</label>
        <textarea id="c-message" name="message" className="input" rows={5} required minLength={5} maxLength={2000} />
      </div>
      {status.type === "error" && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 sm:col-span-2" role="alert">{status.message}</p>}
      <div className="sm:col-span-2">
        <button className="btn btn-primary" disabled={status.type === "loading"}>{status.type === "loading" ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />} Send message</button>
      </div>
    </form>
  );
}
