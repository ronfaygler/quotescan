"use client";

import { useEffect, useRef } from "react";

const GOOGLE_PLACES_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;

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

// Falls back to a plain text input when no Google Places API key is configured.
export default function AddressField({ value, onChange, required, id, invalid }: AddressFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY || !containerRef.current) return;

    let element: google.maps.places.PlaceAutocompleteElement | undefined;
    let selectListener: ((e: Event) => void) | undefined;
    let inputListener: ((e: Event) => void) | undefined;
    let cancelled = false;

    ensureGoogleMapsBootstrap();

    window.google!.maps.importLibrary("places").then((lib) => {
      if (cancelled || !containerRef.current) return;
      const { PlaceAutocompleteElement } = lib as google.maps.PlacesLibrary;
      element = new PlaceAutocompleteElement({
        includedRegionCodes: ["us"],
      });
      if (id) element.id = id;
      element.style.width = "100%";
      element.noInputIcon = true;
      // The widget's own clear button has no light/dark styling hook exposed
      // via ::part(), so on a device in dark mode it renders as an
      // unstyleable black rectangle next to the (correctly light) input.
      // Hiding it is the only way to keep this field looking consistent;
      // the field can still be cleared with backspace.
      element.noClearButton = true;
      // The widget is recreated on every mount (e.g. navigating back to this
      // step), so it must be seeded with whatever was already saved.
      element.value = value;
      containerRef.current.appendChild(element);

      // Selecting a suggestion gives the nicely formatted address...
      selectListener = async (e: Event) => {
        const { placePrediction } = e as unknown as {
          placePrediction: google.maps.places.PlacePrediction;
        };
        const place = placePrediction.toPlace();
        await place.fetchFields({ fields: ["formattedAddress"] });
        if (place.formattedAddress) onChange(place.formattedAddress);
      };
      element.addEventListener("gmp-select", selectListener);

      // ...but plain typing (without picking a suggestion) must still be
      // saved, otherwise the address is silently lost on submit — including
      // the user clearing the field entirely. Only a synthetic, empty
      // "input" event is ignored: the widget can fire one of those on blur
      // when no suggestion was confirmed, which would otherwise wipe out
      // whatever was already saved right as the user moves on (e.g.
      // clicking Next). A real keystroke always dispatches an InputEvent,
      // so that's what distinguishes the two.
      inputListener = (e: Event) => {
        const typed = element!.value;
        if (typed || e instanceof InputEvent) onChange(typed);
      };
      element.addEventListener("input", inputListener);
    });

    return () => {
      cancelled = true;
      if (element && selectListener) element.removeEventListener("gmp-select", selectListener);
      if (element && inputListener) element.removeEventListener("input", inputListener);
      element?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (GOOGLE_PLACES_API_KEY) {
    return <div ref={containerRef} className={invalid ? "address-invalid" : undefined} />;
  }

  const invalidClass = invalid
    ? "border-red-400 ring-2 ring-red-100"
    : "border-zinc-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  return (
    <input
      id={id}
      type="text"
      required={required}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Street address, city, state, ZIP"
      className={`w-full rounded-md border bg-white px-3 py-2 text-base text-zinc-900 focus:outline-none ${invalidClass}`}
    />
  );
}
