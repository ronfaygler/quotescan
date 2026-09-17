"use client";

import { useEffect, useRef } from "react";

const GOOGLE_PLACES_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;

declare global {
  interface Window {
    google?: typeof google;
  }
}

let scriptLoadingPromise: Promise<void> | null = null;

function loadGooglePlacesScript(): Promise<void> {
  if (scriptLoadingPromise) return scriptLoadingPromise;
  scriptLoadingPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_PLACES_API_KEY}&libraries=places`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Places script"));
    document.head.appendChild(script);
  });
  return scriptLoadingPromise;
}

interface AddressFieldProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

// Falls back to a plain text input when no Google Places API key is configured.
export default function AddressField({ value, onChange, required }: AddressFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY || !inputRef.current) return;

    let autocomplete: google.maps.places.Autocomplete | undefined;

    loadGooglePlacesScript().then(() => {
      if (!inputRef.current || !window.google) return;
      autocomplete = new window.google.maps.places.Autocomplete(inputRef.current, {
        types: ["address"],
        componentRestrictions: { country: "us" },
      });
      autocomplete.addListener("place_changed", () => {
        const place = autocomplete?.getPlace();
        if (place?.formatted_address) {
          onChange(place.formatted_address);
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <input
      ref={inputRef}
      type="text"
      required={required}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Street address, city, state, ZIP"
      className="w-full rounded-md border border-zinc-300 px-3 py-2 text-base focus:border-zinc-500 focus:outline-none"
    />
  );
}
