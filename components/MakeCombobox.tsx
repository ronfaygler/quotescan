"use client";

import { useEffect, useRef, useState } from "react";
import { VEHICLE_TEXT_PATTERN } from "@/lib/form-validation";
import { filterMakes, findMake } from "@/lib/vehicle-makes";

const OTHER = "Other";

export default function MakeCombobox({
  id,
  value,
  onChange,
  inputClassName,
}: {
  id: string;
  value: string;
  onChange: (make: string) => void;
  inputClassName: string;
}) {
  // A non-empty value that isn't on the list can only have come from "Other"
  // (e.g. the user navigated back to this step after entering one).
  const [otherSelected, setOtherSelected] = useState(() => value !== "" && !findMake(value));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const focusOtherRef = useRef(false);
  const otherInputRef = useRef<HTMLInputElement>(null);

  const listboxId = `${id}-listbox`;
  const optionId = (i: number) => `${id}-option-${i}`;
  const options = [...filterMakes(otherSelected ? "" : value), OTHER];

  useEffect(() => {
    if (otherSelected && focusOtherRef.current) {
      focusOtherRef.current = false;
      otherInputRef.current?.focus();
    }
  }, [otherSelected]);

  useEffect(() => {
    if (activeIndex >= 0) {
      document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: "nearest" });
    }
  });

  function close() {
    setOpen(false);
    setActiveIndex(-1);
  }

  function select(option: string) {
    close();
    if (option === OTHER) {
      focusOtherRef.current = true;
      setOtherSelected(true);
      onChange("");
    } else {
      setOtherSelected(false);
      onChange(option);
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        autoComplete="off"
        required
        className={inputClassName}
        value={otherSelected ? OTHER : value}
        ref={(el) => {
          el?.setCustomValidity(
            otherSelected || value === "" || findMake(value) ? "" : "Not a known make"
          );
        }}
        onClick={() => setOpen(true)}
        onFocus={(e) => otherSelected && e.target.select()}
        onChange={(e) => {
          setOtherSelected(false);
          onChange(e.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((i) => Math.min(i + 1, options.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && open && activeIndex >= 0) {
            e.preventDefault();
            select(options[activeIndex]);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            close();
          }
        }}
        onBlur={() => {
          close();
          const canonical = findMake(value);
          if (!otherSelected && canonical && canonical !== value) onChange(canonical);
        }}
      />
      {open && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-base shadow-lg ring-1 ring-zinc-200"
        >
          {options.map((option, i) => (
            <li
              key={option}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              // Keeps focus in the input so its blur doesn't close the list first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(option)}
              className={`cursor-pointer px-3 py-2 ${
                i === activeIndex ? "bg-indigo-50 text-indigo-700" : "text-zinc-800"
              } ${option === OTHER ? "border-t border-zinc-100 font-medium" : ""}`}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
      {otherSelected && (
        <div className="mt-2">
          <label className="mb-1 block text-sm font-medium text-zinc-700" htmlFor={`${id}-other`}>
            Other make
          </label>
          <input
            id={`${id}-other`}
            ref={otherInputRef}
            className={inputClassName}
            required
            pattern={VEHICLE_TEXT_PATTERN}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
