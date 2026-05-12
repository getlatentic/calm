import requests


def verify():
    base_url = "http://127.0.0.1:8087"
    headers = {"x-teacher-code": "uncle-tosin"}

    print(f"1. Fetching Workspaces from {base_url}...")
    try:
        resp = requests.get(f"{base_url}/teaching/workspaces", headers=headers)
        resp.raise_for_status()
        workspaces = resp.json()
    except Exception as exc:
        print(f"FAILED to fetch workspaces: {exc}")
        return

    if not workspaces:
        print("No workspaces found. Seeding might have failed.")
        return

    print(f"Found {len(workspaces)} workspaces.")

    for ws in workspaces:
        print(f"Workspace: {ws['name']} | ID: {ws['id']} | Term: {ws.get('term')}")

    target_ws = workspaces[0]
    course_id = target_ws.get("course_id")
    term = target_ws.get("term")
    print(f"Course ID: {course_id}")
    print(f"Term: {term}")

    if not course_id or not term:
        print("FAILED: course_id or term missing from workspace response.")
        return

    if not course_id:
        print("FAILED: course_id missing from workspace response.")
        return

    print(f"\n2. Fetching Teaching Sequence for Course {course_id}...")
    try:
        resp = requests.get(
            f"{base_url}/teaching/term-class-subjects/{course_id}",
            headers=headers,
        )

        if resp.status_code == 404:
            print("Scheme NOT FOUND (404).")
            return

        resp.raise_for_status()
        scheme = resp.json()
        print("SUCCESS: Fetched Teaching Sequence!")
        print(f"Term: {scheme['term']}, Year: {scheme['year']}")
        print(f"Weeks: {len(scheme['weeks'])}")
        if scheme["weeks"]:
            w1 = scheme["weeks"][0]
            print(f"Week 1: {w1['title']}")
            print(f"Periods: {len(w1['lesson_periods'])}")

    except Exception as exc:
        print(f"FAILED to fetch scheme: {exc}")
        if resp:
            print(f"Response: {resp.text}")


if __name__ == "__main__":
    verify()
