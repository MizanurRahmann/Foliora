import { useEffect, useState } from "react";

interface ShelfNameInputProps {
  name: string;
  // Resolves to a message when the name was refused.
  onRename: (name: string) => Promise<string | null>;
}

// A shelf's name as plain text that can be edited: leaving the field saves it.
function ShelfNameInput({ name, onRename }: ShelfNameInputProps) {
  const [draft, setDraft] = useState(name);

  useEffect(() => setDraft(name), [name]);

  const save = async () => {
    const wanted = draft.trim();
    if (wanted === name) {
      setDraft(name);
      return;
    }
    // A refused name goes back to the saved one; the reason is shown by the caller.
    if ((await onRename(wanted)) !== null) setDraft(name);
  };

  return (
    <input
      className="settings-panel__name"
      value={draft}
      maxLength={100}
      aria-label={`Name of ${name}`}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void save()}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(name);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export default ShelfNameInput;
