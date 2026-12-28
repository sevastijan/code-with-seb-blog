import unittest

from mask import Vault, known_spans, regex_spans


class MaskTest(unittest.TestCase):
    def setUp(self):
        self.vault = Vault()

    def mask(self, text):
        return self.vault.mask(text, regex_spans(text) + known_spans(text, {"NAME": "Anna Kowalska"}))

    def test_same_value_same_placeholder(self):
        self.assertEqual(self.mask("Anna Kowalska, a@example.com"), "[NAME_1], [EMAIL_1]")
        self.assertEqual(self.mask("anna kowalska again, b@example.com"), "[NAME_1] again, [EMAIL_2]")

    def test_restore(self):
        self.mask("a@example.com")
        self.assertEqual(self.vault.restore("Sent to [EMAIL_1]."), "Sent to a@example.com.")

    def test_unknown_placeholder_stays(self):
        self.assertEqual(self.vault.restore("[EMAIL_9]"), "[EMAIL_9]")

    def test_stream_split_at_every_point(self):
        self.mask("a@example.com")
        answer = "Sent [1] to [EMAIL_1]. Done [ok"
        for i in range(len(answer)):
            for j in range(i, len(answer)):
                parts = [answer[:i], answer[i:j], answer[j:]]
                self.assertEqual("".join(self.vault.restore_stream(parts)), "Sent [1] to a@example.com. Done [ok")

    def test_long_number_is_not_a_card(self):
        self.assertEqual(self.mask("Tracking 1234567890123456"), "Tracking 1234567890123456")


if __name__ == "__main__":
    unittest.main()
