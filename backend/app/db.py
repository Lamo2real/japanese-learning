"""DynamoDB single-table access. Keys:
EMAIL#<email>  / USER          -> {user_id}
USER#<id>      / PROFILE       -> profile + password hash + stats
USER#<id>      / LESSON#<id>   -> best grade, attempts
USER#<id>      / SRS#<item>    -> spaced-repetition state
USER#<id>      / HIST#<iso ts> -> one finished session (for charts)
USER#<id>      / DONE#<id>     -> saved session result, so a retried save counts once (TTL)
REFRESH#<hash> / TOKEN         -> refresh token record (TTL attribute: ttl)
LOGINFAIL#<email> / COUNT      -> wrong passwords in the current 15 min window (TTL)
"""
import os
from functools import lru_cache

import boto3
from boto3.dynamodb.conditions import Attr, Key
from botocore.exceptions import ClientError


@lru_cache
def table():
    endpoint = os.environ.get("DYNAMODB_ENDPOINT")  # set only for local dynamodb-local
    res = boto3.resource("dynamodb", endpoint_url=endpoint) if endpoint else boto3.resource("dynamodb")
    return res.Table(os.environ.get("TABLE_NAME", "kana-path"))


def get(pk: str, sk: str):
    return table().get_item(Key={"pk": pk, "sk": sk}).get("Item")


def put(item: dict, **kwargs):
    table().put_item(Item=item, **kwargs)


def delete(pk: str, sk: str, **kwargs):
    table().delete_item(Key={"pk": pk, "sk": sk}, **kwargs)


def delete_if(pk: str, sk: str, attr: str, value) -> None:
    """Deletes the item only while item[attr] == value; otherwise leaves it alone."""
    try:
        delete(pk, sk, ConditionExpression=Attr(attr).eq(value))
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise


def delete_all(pk: str, prefix: str = ""):
    """Deletes every item under pk (or only those whose sk starts with prefix)."""
    with table().batch_writer() as batch:
        for item in query_prefix(pk, prefix):
            batch.delete_item(Key={"pk": item["pk"], "sk": item["sk"]})


def profiles() -> list[dict]:
    """Every learner profile. shortcut: a full table scan, fine for a few thousand learners; add a GSI beyond that."""
    kwargs = {"FilterExpression": Attr("sk").eq("PROFILE")}
    items = []
    while True:
        page = table().scan(**kwargs)
        items += page["Items"]
        if "LastEvaluatedKey" not in page:
            return items
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]


def update(pk: str, sk: str, expr: str, values: dict, **kwargs) -> dict:
    """Change only the named attributes, so concurrent writers don't erase each other's fields."""
    return table().update_item(Key={"pk": pk, "sk": sk}, UpdateExpression=expr, ExpressionAttributeValues=values,
                               ReturnValues="ALL_NEW", **kwargs)["Attributes"]


def query_prefix(pk: str, prefix: str, newest: int | None = None) -> list[dict]:
    """All items under pk whose sk starts with prefix, oldest first. newest=N reads only the last N."""
    cond = Key("pk").eq(pk)
    kwargs = {"KeyConditionExpression": cond & Key("sk").begins_with(prefix) if prefix else cond}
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
