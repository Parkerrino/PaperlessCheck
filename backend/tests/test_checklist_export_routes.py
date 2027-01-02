from unittest.mock import patch

import pytest


@pytest.fixture
def authenticated_export_client(client):
    with patch(
        "auth.routes.store.lookup_session",
        return_value={
            "id": 1,
            "username": "export-test",
            "csrf_token": "test-csrf-token",
        },
    ):
        yield client


def test_export_download(authenticated_export_client, mock_db_connection):
    cursor = mock_db_connection.cursor.return_value
    cursor.fetchall.return_value = [
        {
            "checklist_id": 42,
            "checklist_title": "Maschinenprüfung",
            "description": "Ölstand prüfen",
            "item_id": 7,
            "item_title": "Abdeckung schließen",
            "order_index": 0,
            "completed": True,
        },
        {
            "checklist_id": 42,
            "checklist_title": "Maschinenprüfung",
            "description": "Ölstand prüfen",
            "item_id": 8,
            "item_title": "Motor prüfen",
            "order_index": 1,
            "completed": False,
        },
        {
            "checklist_id": 43,
            "checklist_title": "Leere Liste",
            "description": None,
            "item_id": None,
            "item_title": None,
            "order_index": None,
            "completed": None,
        },
    ]

    with patch(
        "routes.checklist_routes.get_db_connection",
        return_value=mock_db_connection,
    ):
        response = authenticated_export_client.get("/api/checklists/export")

    assert response.status_code == 200
    assert response.mimetype == "application/json"
    assert response.headers["Content-Disposition"] == (
        'attachment; filename="paperlesscheck-export.json"'
    )
    assert response.headers["Cache-Control"] == "no-store"
    assert response.get_json() == {
        "format_version": 1,
        "checklists": [
            {
                "title": "Maschinenprüfung",
                "description": "Ölstand prüfen",
                "items": [
                    {
                        "title": "Abdeckung schließen",
                        "order_index": 0,
                        "completed": True,
                    },
                    {
                        "title": "Motor prüfen",
                        "order_index": 1,
                        "completed": False,
                    },
                ],
            },
            {
                "title": "Leere Liste",
                "description": None,
                "items": [],
            },
        ],
    }
    mock_db_connection.commit.assert_not_called()


def test_export_empty_database(authenticated_export_client, mock_db_connection):
    cursor = mock_db_connection.cursor.return_value
    cursor.fetchall.return_value = []

    with patch(
        "routes.checklist_routes.get_db_connection",
        return_value=mock_db_connection,
    ):
        response = authenticated_export_client.get("/api/checklists/export")

    assert response.status_code == 200
    assert response.get_json() == {
        "format_version": 1,
        "checklists": [],
    }


def test_export_database_error(authenticated_export_client):
    with patch(
        "routes.checklist_routes.get_db_connection",
        side_effect=RuntimeError("private database connection details"),
    ):
        response = authenticated_export_client.get("/api/checklists/export")

    assert response.status_code == 500
    assert response.get_json() == {"error": "Internal server error"}
    assert "private database" not in response.get_data(as_text=True)


def test_export_requires_authentication(client):
    with (
        patch("auth.routes.store.lookup_session", return_value=None),
        patch("routes.checklist_routes.get_db_connection") as connection,
    ):
        response = client.get("/api/checklists/export")

    assert response.status_code == 401
    assert response.get_json() == {"error": "Bitte melde dich an."}
    connection.assert_not_called()
