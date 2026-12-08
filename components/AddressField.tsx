"use client";

import { useEffect, useRef, useState } from "react";

const GOOGLE_PLACES_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;
const SUGGESTION_DEBOUNCE_MS = 300;

declare global {
  interface Window {
    google?: typeof google;
  }
}

// Google's official dynamic-library-import bootstrap loader, injected verbatim.
// This is what defines `google.maps.importLibrary` — the classic script URL
// with `loading=async` alone does not.
// https://developers.google.com/maps/documentation/javascript/load-maps-js-api
function ensureGoogleMapsBootstrap(): void {
  if (document.getElementById("gmaps-bootstrap")) return;
  const script = document.createElement("script");
  script.id = "gmaps-bootstrap";
  script.textContent = `(g=>{var h,a,k,p="The Google Maps JavaScript API",c="google",l="importLibrary",q="__ib__",m=document,b=window;b=b[c]||(b[c]={});var d=b.maps||(b.maps={}),r=new Set,e=new URLSearchParams,u=()=>h||(h=new Promise(async(f,n)=>{await (a=m.createElement("script"));e.set("libraries",[...r]+"");for(k in g)e.set(k.replace(/[A-Z]/g,t=>"_"+t[0].toLowerCase()),g[k]);e.set("callback",c+".maps."+q);a.src=\`https://maps.\${c}apis.com/maps/api/js?\`+e;d[q]=f;a.onerror=()=>h=n(Error(p+" could not load."));a.nonce=m.querySelector('script[nonce]')?.nonce||'';m.head.append(a)}));d[l]?console.warn(p+" only loads once. Ignoring:",g):d[l]=(f,...n)=>r.add(f)&&u().then(()=>d[l](f,...n))})({key:"${GOOGLE_PLACES_API_KEY}",v:"weekly"});`;
  document.head.appendChild(script);
}

// The widget's library only starts loading once AddressField itself mounts,
// which (in this app) is step 2 of the survey — right as the user is about
// to type into it. Calling this as early as step 1 mounts warms the same
// `google.maps.importLibrary("places")` cache the field's own effect reads
// from, so by the time the user reaches the field it initializes instantly
// instead of visibly loading in front of them.
export function preloadGooglePlacesLibrary(): void {
  if (!GOOGLE_PLACES_API_KEY) return;
  ensureGoogleMapsBootstrap();
  window.google!.maps.importLibrary("places");
}

interface AddressFieldProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  id?: string;
  invalid?: boolean;
}

interface Suggestion {
  label: string;
  placePrediction: google.maps.places.PlacePrediction;
}

// Renders a plain text input (never Google's own `PlaceAutocompleteElement`
// widget) and, when a Google Places API key is configured, fetches
// suggestions ourselves and shows them in a normal list that we fully
// control. The widget's own prediction dropdown takes over the entire
// screen on narrow/mobile viewports — undocumented, with no CSS or property
// to turn it off — so this field talks to the same underlying Places data
// API directly instead of using that widget.
export default function AddressField({ value, onChange, required, id, invalid }: AddressFieldProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const requestIdRef = useRef(0);
  // Selecting a suggestion calls onChange with its formatted address, which
  // changes `value` and would otherwise re-trigger this same effect below —
  // fetching suggestions for (and reopening the list under) the address the
  // user just picked, so a stray click could re-select a different one.
  const justSelectedRef = useRef(false);

  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY) return;
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      return;
    }
    if (!value.trim()) {
      setSuggestions([]);
      return;
    }

    const requestId = ++requestIdRef.current;
    const timeoutId = setTimeout(async () => {
      ensureGoogleMapsBootstrap();
      const lib = (await window.google!.maps.importLibrary("places")) as google.maps.PlacesLibrary;
      if (requestId !== requestIdRef.current) return;

      // A session covers every keystroke's request up to the one
      // fetchFields call on the place the user eventually picks; reusing a
      // token past that (or never creating one) bills each request
      // individually instead of as one session.
      sessionTokenRef.current ??= new lib.AutocompleteSessionToken();

      let result: { suggestions: google.maps.places.AutocompleteSuggestion[] };
      try {
        result = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: value,
          includedRegionCodes: ["us"],
          sessionToken: sessionTokenRef.current,
        });
      } catch {
        return;
      }
      if (requestId !== requestIdRef.current) return;

      setSuggestions(
        result.suggestions
          .filter((s) => s.placePrediction)
          .map((s) => ({
            label: s.placePrediction!.text.toString(),
            placePrediction: s.placePrediction!,
          }))
      );
      setOpen(true);
    }, SUGGESTION_DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [value]);

  useEffect(() => {
    function handlePointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  async function selectSuggestion(suggestion: Suggestion) {
    const place = suggestion.placePrediction.toPlace();
    await place.fetchFields({ fields: ["formattedAddress"] });
    if (place.formattedAddress) {
      justSelectedRef.current = true;
      onChange(place.formattedAddress);
    }
    setSuggestions([]);
    setOpen(false);
    // The session just spent on fetchFields is no longer valid — the next
    // keystroke starts a new one.
    sessionTokenRef.current = null;
  }

  const invalidClass = invalid
    ? "border-red-400 ring-2 ring-red-100"
    : "border-zinc-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  return (
    <div ref={containerRef} className="relative">
      <input
        id={id}
        type="text"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder="Street address, city, state, ZIP"
        autoComplete="off"
        className={`w-full rounded-md border bg-white px-3 py-2 text-base text-zinc-900 focus:outline-none ${invalidClass}`}
      />
      {GOOGLE_PLACES_API_KEY && open && suggestions.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-zinc-200 bg-white shadow-lg">
          {suggestions.map((suggestion) => (
            <li key={suggestion.placePrediction.placeId}>
              <button
                type="button"
                onClick={() => selectSuggestion(suggestion)}
                className="block w-full px-3 py-2 text-left text-sm text-zinc-900 hover:bg-indigo-50"
              >
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
