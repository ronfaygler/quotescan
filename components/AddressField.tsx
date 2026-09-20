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

interface AddressFieldProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  id?: string;
}

// Falls back to a plain text input when no Google Places API key is configured.
export default function AddressField({ value, onChange, required, id }: AddressFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY || !containerRef.current) return;

    let element: google.maps.places.PlaceAutocompleteElement | undefined;
    let listener: ((e: Event) => void) | undefined;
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
      containerRef.current.appendChild(element);

      listener = async (e: Event) => {
        const { placePrediction } = e as unknown as {
          placePrediction: google.maps.places.PlacePrediction;
        };
        const place = placePrediction.toPlace();
        await place.fetchFields({ fields: ["formattedAddress"] });
        if (place.formattedAddress) onChange(place.formattedAddress);
      };
      element.addEventListener("gmp-select", listener);
    });

    return () => {
      cancelled = true;
      if (element && listener) element.removeEventListener("gmp-select", listener);
      element?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (GOOGLE_PLACES_API_KEY) {
    return <div ref={containerRef} />;
  }

  return (
    <input
      id={id}
      type="text"
      required={required}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Street address, city, state, ZIP"
      className="w-full rounded-md border border-zinc-300 px-3 py-2 text-base focus:border-zinc-500 focus:outline-none"
    />
  );
}
