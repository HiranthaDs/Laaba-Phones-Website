import { useId, useRef, useState } from "react";

const compact = value => value.toLowerCase().replace(/\s+/g, "");

function findSuggestions(value, options, brands) {
  const query = compact(value);
  const tokens = value.trim().toLowerCase().split(/\s+/);
  const results = brands.filter(brand => compact(brand).startsWith(query) && compact(brand) !== query).slice(0, 5);
  const otherMatches = [];
  for (const option of options) {
    const name = compact(option);
    if (name.startsWith(query)) results.push(option);
    else if (otherMatches.length < 8 && tokens.every(token => name.includes(token))) otherMatches.push(option);
    if (results.length >= 8) break;
  }
  return [...new Set([...results, ...otherMatches])].slice(0, 8);
}

export default function ExchangeField({ label, example, options, brands = [] }) {
  const id = useId();
  const list = useRef(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = open ? findSuggestions(value, options, brands) : [];
  const expanded = suggestions.length > 0;

  function choose(option) {
    const isBrand = brands.includes(option);
    setValue(isBrand ? option + " " : option);
    setOpen(isBrand);
    setActive(-1);
  }

  function onKeyDown(event) {
    if (event.key === "Escape" && expanded) {
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const index = event.key === "ArrowDown" ? Math.min(active + 1, Math.max(0, suggestions.length - 1)) : Math.max(0, active - 1);
      setActive(index);
      list.current?.children[index]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && expanded && suggestions[active]) {
      event.preventDefault();
      choose(suggestions[active]);
    }
  }

  return <div className={`exchange-field exchange-field-${label.toLowerCase()}`}>
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" name={label} placeholder={example} required pattern=".*\S.*" autoComplete="off"
      role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded ? id + "-list" : undefined}
      aria-activedescendant={expanded && suggestions[active] ? `${id}-${active}` : undefined} value={value}
      onChange={event => { setValue(event.target.value); setOpen(true); setActive(-1); }}
      onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setActive(-1); }} onKeyDown={onKeyDown} />
    {expanded && <ul id={id + "-list"} ref={list} role="listbox" aria-label={`${label} suggestions`}>
      {suggestions.map((option, index) => <li role="option" key={option} id={`${id}-${index}`} aria-selected={index === active}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>{option}</li>)}
    </ul>}
  </div>;
}
