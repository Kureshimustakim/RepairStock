"""Small helpers that need no database."""
import pytest

from app.utils.money import paise_to_rupees, rupees_to_paise


def test_money_helpers():
    assert rupees_to_paise("1,250.50") == 125050
    assert rupees_to_paise(700) == 70000
    assert rupees_to_paise("") == 0
    assert rupees_to_paise("0.005") == 1  # rounds half up
    assert paise_to_rupees(125050) == "1250.50"
    assert paise_to_rupees(-5) == "-0.05"
    with pytest.raises(ValueError):
        rupees_to_paise("abc")
