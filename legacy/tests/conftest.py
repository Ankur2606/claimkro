import os
import tempfile
from pathlib import Path

os.environ.setdefault("DATABASE_URL", f"sqlite:///{Path(tempfile.mkdtemp()) / 'test.db'}")
os.environ.setdefault("DATA_DIR", tempfile.mkdtemp())

import pytest  # noqa: E402

from app.db import SessionLocal, init_db  # noqa: E402
from app.models import Policy, Sku  # noqa: E402
from app.seed import ledger_snapshot, seed  # noqa: E402


@pytest.fixture(scope="session")
def db():
    init_db()
    session = SessionLocal()
    merchant = seed(session)
    yield session, merchant
    session.close()


@pytest.fixture(scope="session")
def ctx_factory(db):
    from app.domain.catalog import rows as catalog_rows
    from app.harness.tools import RunContext

    session, merchant = db
    policy = session.query(Policy).filter_by(merchant_id=merchant.id).first()
    from app.seed import sku_index
    skus_by_id = sku_index(session)

    def make(sess=None, merch=None, pol=None, skus=None):
        sess = sess or session
        lines, sales = ledger_snapshot(sess, (merch or merchant).id)
        return RunContext(session=sess, merchant_id=(merch or merchant).id, policy=pol or policy,
                          skus_by_id=skus or skus_by_id, catalog=catalog_rows(),
                          purchase_lines=lines, sales_total_paise=sales, provider_name="baseline")

    make.skus_by_id = skus_by_id
    make.policy = policy
    make.merchant = merchant
    return make
