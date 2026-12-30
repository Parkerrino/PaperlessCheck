const germanTitleCollator = new Intl.Collator('de');

export function sortChecklists(checklists, sortBy) {
  const sortedChecklists = [...checklists];
  const compareId = (a, b) => a.id - b.id;

  switch (sortBy) {
    case 'title-asc':
      sortedChecklists.sort((a, b) =>
        germanTitleCollator.compare(a.title, b.title) || compareId(a, b)
      );
      break;

    case 'title-desc':
      sortedChecklists.sort((a, b) =>
        germanTitleCollator.compare(b.title, a.title) || compareId(a, b)
      );
      break;

    case 'created_at-asc':
    case 'created_at-desc':
    default: {
      const direction = sortBy === 'created_at-asc' ? 1 : -1;
      sortedChecklists.sort((a, b) => {
        const aDate = Date.parse(a.created_at);
        const bDate = Date.parse(b.created_at);
        const aHasDate = Number.isFinite(aDate);
        const bHasDate = Number.isFinite(bDate);

        if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
        if (!aHasDate) return compareId(a, b);

        return direction * (aDate - bDate) || compareId(a, b);
      });
      break;
    }
  }

  return sortedChecklists;
}