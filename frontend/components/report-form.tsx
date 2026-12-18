
"use client";

import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  X,
  UploadCloud,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";

import { toast } from "sonner";
import { api } from "../lib/api";
import { categories, type ReportDraft } from "../lib/items";

function localDateTimeValue(value?: string) {
  const now = value ? new Date(value) : new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export default function ReportForm({
  type,
  draft,
  onClose,
  onPublished,
}: {
  type: "lost" | "found";
  draft?: ReportDraft;
  onClose: () => void;
  onPublished: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [filename, setFilename] = useState("");
  const reducedMotion = useReducedMotion();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    const data = new FormData(event.currentTarget);
    data.set("type", type);

    const date = new Date(String(data.get("occurredAt")));

    if (!Number.isNaN(date.getTime())) {
      data.set("occurredAt", date.toISOString());
    }

    const image = data.get("image");

    if (image instanceof File && !image.size) {
      data.delete("image");
    }

    try {
      await api("/items", {
        method: "POST",
        body: data,
      });

      toast.success("Your report has been published");
      onPublished();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to publish report"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label={`Report ${type} item`}
        className="portal-modal"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
      >
        <div className="flex justify-between items-start mb-6">
          <div>
            <p className="hero-label mb-4">
              Campus recovery / New report
            </p>

            <h2 className="editorial text-4xl">
              {type === "lost"
                ? "What went missing?"
                : "What did you find?"}
            </h2>

            <p className="muted mt-3">
              A few details can help reconnect an item
              with its owner.
            </p>
          </div>

          <button disabled={loading} onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="space-y-5">
          <label className="block border border-dashed border-[#555049] rounded-xl p-7 text-center cursor-pointer hover:bg-white/5">
            <UploadCloud size={28} className="mx-auto mb-3" />

            <p className="text-sm">
              {filename || "Upload an item photograph"}
            </p>

            <p className="muted mt-2">
              Optional · Maximum 5 MB
            </p>

            <input
              type="file"
              name="image"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                setFilename(e.target.files?.[0]?.name || "")
              }
            />
          </label>

          <div>
            <label className="portal-label" htmlFor="title">
              Item name
            </label>

            <input
              id="title"
              name="title"
              defaultValue={draft?.title}
              className="portal-input"
              required
              maxLength={100}
              placeholder="e.g. Black Sony headphones"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="portal-label" htmlFor="category">
                Category
              </label>

              <select id="category" name="category" className="portal-input" defaultValue={draft?.category || categories[0]} required>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="portal-label" htmlFor="color">
                Colour
              </label>

              <input
                id="color"
                name="color"
                defaultValue={draft?.color}
                className="portal-input"
                placeholder="e.g. Black"
              />
            </div>
          </div>

          <div>
            <label className="portal-label" htmlFor="brand">
              Brand (optional)
            </label>

            <input id="brand" name="brand" className="portal-input" defaultValue={draft?.brand} />
          </div>

          <div>
            <label className="portal-label" htmlFor="location">
              Where was it {type}?
            </label>

            <input
              id="location"
              name="location"
              defaultValue={draft?.location}
              className="portal-input"
              required
              maxLength={150}
              placeholder="e.g. Central library, second floor"
            />
          </div>

          <div>
            <label className="portal-label" htmlFor="occurredAt">
              Date and time
            </label>

            <input
              id="occurredAt"
              type="datetime-local"
              name="occurredAt"
              className="portal-input"
              required
              defaultValue={localDateTimeValue(draft?.occurredAt)}
            />
          </div>

          <div>
            <label className="portal-label" htmlFor="description">
              Additional details
            </label>

            <textarea
              id="description"
              name="description"
              defaultValue={draft?.description}
              rows={4}
              className="portal-input resize-none"
              placeholder="Describe its appearance, condition or other identifiable details..."
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="ivory-button w-full"
          >
            {loading ? (
              <LoaderCircle className="animate-spin" size={18} />
            ) : (
              <>
                Publish {type} report
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      </motion.section>
    </div>
  );
}
