from uuid import uuid4


def test_checklist_lifecycle(client):
    """Verify the checklist lifecycle against a real database."""
    base = "/api/checklists"
    title = f"Integration Test {uuid4()}"

    response = client.post(
        base,
        json={"title": title, "description": "Automated Test"},
    )
    assert response.status_code == 201, response.get_data(as_text=True)
    checklist_id = response.get_json()["id"]

    try:
        # Add an item.
        response = client.post(
            f"{base}/{checklist_id}/items",
            json={"title": "Test task", "order_index": 1},
        )
        assert response.status_code == 201, response.get_data(as_text=True)
        item_id = response.get_json()["id"]

        # Mark it as completed.
        response = client.put(
            f"{base}/items/{item_id}",
            json={
                "title": "Test task",
                "completed": True,
                "order_index": 1,
            },
        )
        assert response.status_code == 200, response.get_data(as_text=True)

        # A separate request must read the saved values.
        response = client.get(f"{base}/{checklist_id}")
        assert response.status_code == 200
        checklist = response.get_json()
        assert checklist["title"] == title
        assert len(checklist["items"]) == 1
        item = checklist["items"][0]
        assert item["id"] == item_id
        assert item["title"] == "Test task"
        assert item["completed"] is True

        # Deleting the checklist must also remove its item.
        response = client.delete(f"{base}/{checklist_id}")
        assert response.status_code == 200
        assert client.get(f"{base}/{checklist_id}").status_code == 404
        assert client.delete(f"{base}/items/{item_id}").status_code == 404
    finally:
        # Clean up this test's checklist even after a failed assertion.
        client.delete(f"{base}/{checklist_id}")


def test_checklist_export_with_real_database(client):
    """Export persisted items in order, including an empty checklist."""
    base = "/api/checklists"
    marker = str(uuid4())
    populated_title = f"Exportprüfung {marker}"
    empty_title = f"Leere Liste {marker}"
    created_ids = []

    try:
        # Create two independent checklists.
        for title in (populated_title, empty_title):
            response = client.post(
                base,
                json={"title": title, "description": "Grüße aus Hamburg"},
            )
            assert response.status_code == 201, response.get_data(as_text=True)
            created_ids.append(response.get_json()["id"])

        checklist_id = created_ids[0]

        # Insert out of order; equal positions should sort by ascending ID.
        for title, position, completed in (
            ("Später prüfen", 2, False),
            ("Zuerst prüfen", 1, True),
            ("Danach prüfen", 1, False),
        ):
            response = client.post(
                f"{base}/{checklist_id}/items",
                json={"title": title, "order_index": position},
            )
            assert response.status_code == 201, response.get_data(as_text=True)
            item_id = response.get_json()["id"]

            if completed:
                response = client.put(
                    f"{base}/items/{item_id}",
                    json={
                        "title": title,
                        "order_index": position,
                        "completed": True,
                    },
                )
                assert response.status_code == 200, response.get_data(as_text=True)

        response = client.get(f"{base}/export")
        assert response.status_code == 200, response.get_data(as_text=True)
        payload = response.get_json()
        assert payload["format_version"] == 1

        # Inspect only this test's data; existing checklists may also be exported.
        populated = [
            entry
            for entry in payload["checklists"]
            if entry["title"] == populated_title
        ]
        empty = [
            entry for entry in payload["checklists"] if entry["title"] == empty_title
        ]

        assert populated == [
            {
                "title": populated_title,
                "description": "Grüße aus Hamburg",
                "items": [
                    {
                        "title": "Zuerst prüfen",
                        "order_index": 1,
                        "completed": True,
                    },
                    {
                        "title": "Danach prüfen",
                        "order_index": 1,
                        "completed": False,
                    },
                    {
                        "title": "Später prüfen",
                        "order_index": 2,
                        "completed": False,
                    },
                ],
            }
        ]
        assert empty == [
            {
                "title": empty_title,
                "description": "Grüße aus Hamburg",
                "items": [],
            }
        ]
    finally:
        for checklist_id in reversed(created_ids):
            client.delete(f"{base}/{checklist_id}")
