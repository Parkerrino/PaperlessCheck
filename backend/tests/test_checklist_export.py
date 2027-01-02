from copy import deepcopy

from services.export_service import build_checklist_export


def test_exports_checklist_and_item_data():
    checklists = [
        {
            "id": 42,
            "title": "Maschinenprüfung",
            "description": "Ölstand prüfen",
            "created_at": "2027-01-01",
            "items": [
                {
                    "id": 7,
                    "checklist_id": 42,
                    "title": "Schutzabdeckung schließen",
                    "order_index": 2,
                    "completed": True,
                },
                {
                    "id": 8,
                    "checklist_id": 42,
                    "title": "Motor starten",
                    "order_index": 3,
                    "completed": False,
                },
            ],
        }
    ]
    original = deepcopy(checklists)

    result = build_checklist_export(checklists)

    assert result == {
        "format_version": 1,
        "checklists": [
            {
                "title": "Maschinenprüfung",
                "description": "Ölstand prüfen",
                "items": [
                    {
                        "title": "Schutzabdeckung schließen",
                        "order_index": 2,
                        "completed": True,
                    },
                    {
                        "title": "Motor starten",
                        "order_index": 3,
                        "completed": False,
                    },
                ],
            }
        ],
    }
    assert checklists == original


def test_exports_empty_collection():
    assert build_checklist_export([]) == {
        "format_version": 1,
        "checklists": [],
    }


def test_exports_checklist_without_items():
    result = build_checklist_export(
        [{"title": "Leere Liste", "description": "", "items": []}]
    )

    assert result["checklists"] == [
        {"title": "Leere Liste", "description": "", "items": []}
    ]


def test_preserves_nullable_fields():
    result = build_checklist_export(
        [
            {
                "title": "Altdaten",
                "description": None,
                "items": [
                    {
                        "title": "Alter Eintrag",
                        "order_index": None,
                        "completed": None,
                    }
                ],
            }
        ]
    )

    checklist = result["checklists"][0]
    assert checklist["description"] is None
    assert checklist["items"][0]["order_index"] is None
    assert checklist["items"][0]["completed"] is None
