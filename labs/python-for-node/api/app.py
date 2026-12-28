"""A small orders API that shows where FastAPI differs from Express."""
import asyncio
import time
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI()
log: list[str] = []


class NewOrder(BaseModel):
    """The body of a request; numbers in strings are converted."""

    book_id: int
    quantity: int = Field(ge=1, le=10)


class StrictOrder(NewOrder):
    """The same body without conversion and without unknown fields."""

    model_config = ConfigDict(strict=True, extra="forbid")


class Order(BaseModel):
    """What the client gets back."""

    id: int
    book_id: int
    quantity: int


async def connection() -> AsyncIterator[str]:
    """Open one connection for a request and close it afterwards."""
    log.append("open")
    try:
        yield "connection"
    finally:
        log.append("close")


Connection = Annotated[str, Depends(connection)]


def current_user(db: Connection) -> str:
    """Depend on the same connection as the route; runs in the thread pool."""
    return f"user from {db}"


async def current_user_async(db: Connection) -> str:
    """Do the same on the event loop."""
    return f"user from {db}"


@app.post("/orders", status_code=201)
async def create(order: NewOrder, db: Connection, user: Annotated[str, Depends(current_user)]) -> Order:
    """Return a record with an internal field that must not leave the server."""
    return {"id": 1, **order.model_dump(), "supplier_price": 4.2}


@app.post("/orders/async-user", status_code=201)
async def create_async_user(order: NewOrder, db: Connection, user: Annotated[str, Depends(current_user_async)]) -> Order:
    """Do the same as create, with the asynchronous dependency."""
    return {"id": 1, **order.model_dump(), "supplier_price": 4.2}


@app.post("/orders/strict", status_code=201)
async def create_strict(order: StrictOrder) -> Order:
    """Accept only the declared fields, with the declared types."""
    return {"id": 1, **order.model_dump()}


@app.get("/orders/{order_id}")
async def read(order_id: int) -> Order:
    """Fail for every order except the first."""
    if order_id != 1:
        raise HTTPException(404, "No such order")
    return Order(id=1, book_id=7, quantity=2)


@app.get("/log")
async def read_log() -> list[str]:
    """Return what the dependency did."""
    return log


@app.get("/wait/blocking")
async def wait_blocking() -> dict[str, bool]:
    """Block the event loop, as a synchronous database driver does."""
    time.sleep(0.1)
    return {"ok": True}


@app.get("/wait/thread")
def wait_thread() -> dict[str, bool]:
    """Do the same in the thread pool, because this is a plain function."""
    time.sleep(0.1)
    return {"ok": True}


@app.get("/wait/await")
async def wait_await() -> dict[str, bool]:
    """Wait without blocking."""
    await asyncio.sleep(0.1)
    return {"ok": True}


@app.get("/health")
async def health() -> dict[str, bool]:
    """Answer at once."""
    return {"ok": True}
