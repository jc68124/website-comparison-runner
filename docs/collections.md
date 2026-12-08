# Managing URL collections

URL collections opens a compact list of saved configurations. Create collection or Edit opens the editor. Save returns to the list; Run starts a saved collection without opening the editor. Parallel pages is now saved with each collection (old collections default to four). Previous history and captures are not modified by editing or deleting a collection.

## JSON configuration exchange

Export on an individual row opens a raw, formatted JSON object, with Copy JSON and Save JSON file. Export all produces an array of collection objects. Import JSON accepts either form from pasted text or a selected file. The entire batch is validated before anything is saved; duplicate names receive a numbered suffix and never overwrite existing collections. A single exported object is also usable as a CLI profile, subject to the CLI's existing desktop authentication restriction.

JSON includes URLs, capture settings, browser pairs, parallel pages, comparison rules, journey configuration and authentication profile references. It does not include cookies, stored session state, captures or history. Authentication IDs are local; reassign missing profiles on another installation before running. Review URLs and literal journey values for sensitive data before sharing. Use fillSecret environment references instead of storing passwords as literal journey values. Each import/export is limited to 200 collections and 2 MB.

## Shared page paths

In the editor, switch a completed paired URL collection to Shared page paths to convert it automatically. Every row must have the same reference origin and the same set of target origins, and every target must have an identical path, query and fragment to its reference. Conversion refuses duplicate paths or any mapping that would change the original comparison requests. Browser pairs, rules and URL-specific authentication assignments are retained. Switching back to Paired URLs expands the same requests into groups. If a collection has genuinely different page mappings, retain Paired URLs or transform a JSON copy manually. No saved configuration changes until you save.
