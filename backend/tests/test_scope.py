"""Tests du périmètre légal — le point le plus critique du backend."""
from __future__ import annotations

import pytest

from app.scope import ScopeError, load_scope, validate_target

SCOPE = """\
# commentaire ignoré
http://localhost:54321
127.0.0.1:54321
*.supabase.co
192.168.0.0/24
https://atelier-demo.supabase.co
"""


@pytest.fixture()
def scope_file(tmp_path):
    f = tmp_path / "scope.txt"
    f.write_text(SCOPE, encoding="utf-8")
    return f


def test_load_strips_comments_and_blanks(scope_file):
    entries = load_scope(scope_file)
    assert "localhost:54321" in entries
    assert "127.0.0.1:54321" in entries
    assert "*.supabase.co" in entries
    assert "192.168.0.0/24" in entries
    assert not any(e.startswith("#") for e in entries)


def test_url_entry_drops_scheme_and_path(scope_file):
    assert "atelier-demo.supabase.co" in load_scope(scope_file)


def test_exact_host_and_port(scope_file):
    assert validate_target("http://localhost:54321/rest/v1", scope_file) == "http://localhost:54321"


def test_port_mismatch_refused(scope_file):
    with pytest.raises(ScopeError):
        validate_target("http://localhost:3000", scope_file)


def test_missing_scheme_defaults_http(scope_file):
    assert validate_target("localhost:54321", scope_file) == "http://localhost:54321"


def test_wildcard_subdomain_allowed(scope_file):
    assert validate_target("https://xyz.supabase.co", scope_file) == "https://xyz.supabase.co"


def test_wildcard_bare_domain_allowed(scope_file):
    assert validate_target("https://supabase.co", scope_file) == "https://supabase.co"


def test_cidr_range_allowed(scope_file):
    assert validate_target("192.168.0.42:54321", scope_file) == "http://192.168.0.42:54321"


def test_cidr_outside_range_refused(scope_file):
    with pytest.raises(ScopeError):
        validate_target("192.168.1.42", scope_file)


def test_unrelated_host_refused(scope_file):
    with pytest.raises(ScopeError):
        validate_target("https://example.com", scope_file)


def test_empty_scope_refuses_everything(tmp_path):
    f = tmp_path / "scope.txt"
    f.write_text("# rien\n", encoding="utf-8")
    with pytest.raises(ScopeError):
        validate_target("localhost:54321", f)


def test_missing_scope_file_refuses(tmp_path):
    with pytest.raises(ScopeError):
        validate_target("localhost:54321", tmp_path / "nope.txt")


def test_scheme_garbage_refused(scope_file):
    with pytest.raises(ScopeError):
        validate_target("gopher://localhost:54321", scope_file)


def test_target_with_spaces_refused(scope_file):
    with pytest.raises(ScopeError):
        validate_target("localhost:54321/x y", scope_file)
