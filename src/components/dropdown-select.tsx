import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";

export type DropdownOption = {
    value: string;
    label: string;
};

export type DropdownGroup = {
    label: string;
    options: DropdownOption[];
};

export type DropdownSelectProps = {
    value: string;
    onChange: (val: string) => void;
    options?: DropdownOption[];
    groups?: DropdownGroup[];
    placeholder?: string;
    className?: string;
};

export function DropdownSelect({ value, onChange, options, groups, placeholder, className }: DropdownSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    let displayLabel = placeholder || "Select...";

    if (options) {
        const opt = options.find(o => o.value === value);
        if (opt) displayLabel = opt.label;
    }

    if (groups) {
        for (const g of groups) {
            const opt = g.options.find(o => o.value === value);
            if (opt) displayLabel = opt.label;
        }
    }

    return (
        <div className={`custom-dropdown ${className || ""}`} ref={containerRef}>
            <button
                type="button"
                className="custom-dropdown-trigger"
                onClick={() => setIsOpen(!isOpen)}
                title={displayLabel}
            >
                <span className="custom-dropdown-value">{displayLabel}</span>
                <ChevronDown size={14} className={`custom-dropdown-icon ${isOpen ? "is-open" : ""}`} />
            </button>

            {isOpen && (
                <div className="custom-dropdown-menu">
                    {options && options.map((opt) => (
                        <button
                            type="button"
                            key={opt.value}
                            className={`custom-dropdown-item ${opt.value === value ? "is-selected" : ""}`}
                            onClick={() => { onChange(opt.value); setIsOpen(false); }}
                        >
                            {opt.label}
                        </button>
                    ))}

                    {groups && groups.map((g, idx) => (
                        <div className="custom-dropdown-group" key={idx}>
                            {g.label && <div className="custom-dropdown-label">{g.label}</div>}
                            {g.options.map(opt => (
                                <button
                                    type="button"
                                    key={opt.value}
                                    className={`custom-dropdown-item ${opt.value === value ? "is-selected" : ""}`}
                                    onClick={() => { onChange(opt.value); setIsOpen(false); }}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
