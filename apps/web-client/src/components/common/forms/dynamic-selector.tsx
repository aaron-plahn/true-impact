import { useEffect, useState } from "react";
import { JSX } from "react/jsx-runtime";
import { config } from "../../../config";
import { useDebounce } from "../../../shared";
import { Loading } from "../../loading";

export interface DynamicSelectorProps {
  name: string;
  onChange: (newValue: string | undefined) => void;
  // the API endpoint for active search
  searchUrl: string;
  isRequired?: boolean;
}

export const DynamicSelector = ({
  name,
  searchUrl,
  onChange,
  isRequired,
}: DynamicSelectorProps): JSX.Element => {
  const [searchText, setSearchText] = useState<string>("");

  const [entityId, setEntityId] = useState<string | undefined>(undefined);

  const [highlightendIndex, setHighlightedIndex] = useState<number | undefined>(
    undefined,
  );

  const debouncedSearchText = useDebounce(searchText, 500);

  const [results, setResults] = useState<{ id: string; label: string }[]>([]);

  const [isLoading, setIsLoading] = useState(true);

  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    fetch(`${config.API_URL}${searchUrl}`, {
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
      credentials: "include",
      body: JSON.stringify({
        searchText:
          debouncedSearchText === "" ? undefined : debouncedSearchText,
      }),
    })
      .then((result) => {
        return result.json();
      })
      .then((resultJSON) => {
        setResults(
          (resultJSON as { results: { id: string; label: string }[] }).results,
        );

        setIsLoading(false);
      })
      .catch((_e) => {
        setError(
          new Error(`Failed to load community selection from the server.`),
        );

        setIsLoading(false);
      });
  }, [debouncedSearchText, searchUrl]);

  if (isLoading) {
    return <Loading />;
  }

  if (error) {
    return (
      <div>
        Failed to load dynamic selection menu [{name}] from the server. Refresh
        the page to try again.
      </div>
    );
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      setHighlightedIndex((n) =>
        // If the highlighted index is not yet set, default it to 0
        typeof n === "number" ? (n + 1) % results.length : 0,
      );
    }

    if (e.key === "ArrowUp") {
      setHighlightedIndex((n) => {
        if (typeof n !== "number" || n === 0) {
          return results.length - 1;
        }

        return n - 1;
      });
    }

    // `0` is "truthy" for the purposes of this check
    if (e.key === "Enter" && typeof highlightendIndex == "number") {
      console.log({ newEntityId: results[highlightendIndex].id });

      const selectedEntity = results[highlightendIndex];

      e.preventDefault();

      setEntityId(selectedEntity.id);

      onChange(selectedEntity.id);

      setHighlightedIndex(undefined);

      setSearchText(selectedEntity.label);
    }
  };

  return (
    <div>
      {/* TODO We may want to use a MUI input here for presentation */}
      <input
        required={Boolean(isRequired)}
        id={`${name}-input`}
        data-testid={`${name}-input`}
        type="text"
        value={searchText}
        onChange={(e) => {
          // clear selection
          setEntityId(undefined);

          onChange(undefined);

          setSearchText(e.target.value);
        }}
        onKeyDown={(e) => {
          // @ts-expect-error Why do React generics never line up?
          handleKeyDown(e);
        }}
      />
      <ul data-testid={`${name}-selection-menu`}>
        {!entityId
          ? (results || []).map((r, index) => (
              <li
                data-testid={`${name}-option-${r.label}`}
                key={r.id}
                onClick={() => {
                  setEntityId(r.id);

                  onChange(r.id);

                  setSearchText(r.label);
                }}
                // TODO Can't we set a class or do this by some other means?
                // TODO Pull the color from a theme.
                /**
                 * We decided not to use MUI's `Select` for the implementation of this
                 * searchable list. This is because the React abstractions around the `Select`
                 * state made opening the list on search result rather awkward.
                 *
                 * We could use non-form MUI elements to make the list itself look
                 * more consistent with the other form elements.
                 */
                style={{
                  backgroundColor:
                    index === highlightendIndex ? "#1976d2" : "white",
                  listStyleType: "none",
                }}
              >
                {r.label}
              </li>
            ))
          : null}
      </ul>
    </div>
  );
};
