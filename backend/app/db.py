"""DynamoDB single-table access. Keys:
EMAIL#<email>  / USER          -> {user_id}
USER#<id>      / PROFILE       -> profile + password hash + stats
USER#<id>      / LESSON#<id>   -> best grade, attempts
USER#<id>      / SRS#<item>    -> spaced-repetition state
USER#<id>      / HIST#<iso ts> -> one finished session (for charts)
REFRESH#<hash> / TOKEN         -> refresh token record (TTL attribute: ttl)
"""
import os
from functools import lru_cache

import boto3
from boto3.dynamodb.conditions import Key


@lru_cache
def table():
    endpoint = os.environ.get("DYNAMODB_ENDPOINT")  # set only for local dynamodb-local
    res = boto3.resource("dynamodb", endpoint_url=endpoint) if endpoint else boto3.resource("dynamodb")
    return res.Table(os.environ.get("TABLE_NAME", "kana-path"))


def get(pk: str, sk: str):
    return table().get_item(Key={"pk": pk, "sk": sk}).get("Item")


def put(item: dict, **kwargs):
    table().put_item(Item=item, **kwargs)


def query_prefix(pk: str, prefix: str, newest: int | None = None) -> list[dict]:
    """All items under pk whose sk starts with prefix, oldest first. newest=N reads only the last N."""
    kwargs = {"KeyConditionExpression": Key("pk").eq(pk) & Key("sk").begins_with(prefix)}
    if newest:
        return table().query(**kwargs, ScanIndexForward=False, Limit=newest)["Items"][::-1]
    items = []
    while True:
        page = table().query(**kwargs)
        items += page["Items"]
        if "LastEvaluatedKey" not in page:
            return items
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]


def create_table_if_missing():
    """Local dev / tests only. In AWS, Terraform owns the table."""
    t = table()
    client = t.meta.client
    if t.name in client.list_tables()["TableNames"]:
        return
    client.create_table(
        TableName=t.name,
        KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
        AttributeDefinitions=[{"AttributeName": "pk", "AttributeType": "S"}, {"AttributeName": "sk", "AttributeType": "S"}],
        BillingMode="PAY_PER_REQUEST",
    )
    client.get_waiter("table_exists").wait(TableName=t.name)
