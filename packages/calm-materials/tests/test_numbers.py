from calm_materials.checks.numbers import numbers_in


def test_a_comma_between_three_digits_groups_thousands() -> None:
    assert numbers_in("8,315 steps and 10,000 m") == ["8315", "10000"]


def test_a_list_of_fractions_without_spaces_keeps_each_number() -> None:
    assert numbers_in("1/3,2/5,3/7") == ["1", "3", "2", "5", "3", "7"]


def test_a_comma_before_more_or_fewer_than_three_digits_separates_numbers() -> None:
    assert numbers_in("12,34 and 5,6789") == ["12", "34", "5", "6789"]


def test_decimals_stay_whole() -> None:
    assert numbers_in("0.6 m and 1,234.5 g") == ["0.6", "1234.5"]
