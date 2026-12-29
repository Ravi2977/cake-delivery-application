import { MessageCircle } from "lucide-react";

/** Floating "chat with us" button. Hidden when no WhatsApp number is set in the admin panel. */
export function WhatsAppButton({ number, siteName }: { number: string; siteName: string }) {
  const digits = (number || "").replace(/\D/g, "");
  if (!digits) return null;
  return (
    <a
      href={`https://wa.me/${digits}?text=${encodeURIComponent(`Hi ${siteName}, I have a question.`)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed right-4 bottom-24 z-30 grid size-13 place-items-center rounded-full bg-[#25d366] text-white shadow-lift transition-transform hover:scale-110 lg:right-6 lg:bottom-6"
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-[#25d366] opacity-25 [animation-duration:2.4s]" />
      <MessageCircle className="relative size-6" />
    </a>
  );
}
