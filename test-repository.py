# SPDX-License-Identifier: BSD-2-Clause
import unittest
from unittest.mock import patch

import repository as repo


class Matrix(unittest.TestCase):
    def setUp(self):
        plans = repo.plans_directory()
        inventory = {tuple(line.split('|')[:3]) for name in ('laptop.ports', 'standalone.ports')
                     for line in (plans / name).read_text().splitlines()}
        self.stages = [({'abi': abi, 'snapshot': 'a' * 40 + f'-{i}', 'keySha256': repo.TRUSTED_KEY},
                        inventory.copy()) for i, abi in enumerate(repo.BASES, 1)]

    def test_keys(self):
        self.assertEqual({repo.manifest_key(abi) for abi in repo.BASES}, {
            'releases.json', 'releases-16.json', 'releases-15-aarch64.json', 'releases-16-aarch64.json'})
        with self.assertRaises(ValueError):
            repo.manifest_key('FreeBSD:16:arm')

    def test_inventory(self):
        repo.check_matrix(self.stages)
        with self.assertRaises(ValueError):
            repo.check_matrix(self.stages[:-1])
        with self.assertRaises(ValueError):
            repo.check_matrix(self.stages[:-1] + self.stages[:1])
        self.stages[-1][1].pop()
        with self.assertRaises(ValueError):
            repo.check_matrix(self.stages)

    def test_identity(self):
        for field in ('snapshot', 'keySha256'):
            with patch.dict(self.stages[0][0], {field: 'c' * 64}):
                with self.assertRaises(ValueError):
                    repo.check_matrix(self.stages)


if __name__ == '__main__':
    unittest.main()
