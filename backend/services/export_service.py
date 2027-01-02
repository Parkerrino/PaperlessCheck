from typing import Any


def build_checklist_export(
    checklists: list[dict[str, Any]],
) -> dict[str, Any]:
    """Build a versioned export containing only checklist data."""
    return {
        "format_version": 1,
        "checklists": [
            {
                "title": checklist["title"],
                "description": checklist["description"],
                "items": [
                    {
                        "title": item["title"],
                        "order_index": item["order_index"],
                        "completed": item["completed"],
                    }
                    for item in checklist["items"]
                ],
            }
            for checklist in checklists
        ],
    }
