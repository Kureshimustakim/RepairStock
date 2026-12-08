"""Text clean-up and part names."""


def clean(value) -> str:
    return " ".join(str(value or "").split())


def norm_key(value) -> str:
    return clean(value).lower()


def part_label(company: str, model: str, category_label: str, mark: str = "", quality: str = "") -> str:
    """'Vivo Y200 Display Mercury AAA'."""
    return " ".join(b for b in (company, model, category_label, mark, quality) if b)
