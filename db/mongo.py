import os
from pymongo import MongoClient, ASCENDING
import gridfs
from dotenv import load_dotenv

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(ROOT_DIR, ".env"))

MONGO_URI = os.environ.get("MONGO_URI", "mongodb://127.0.0.1:27017")


mongo_client = MongoClient(MONGO_URI)
mongo_db = mongo_client["college_connect"]
fs = gridfs.GridFS(mongo_db)


users_collection = mongo_db["users"]
conversations_collection = mongo_db["conversations"]
messages_collection = mongo_db["messages"]
groups_collection = mongo_db["groups"]
group_messages_collection = mongo_db["group_messages"]
resources_collection = mongo_db["resources"]
attendance_collection = mongo_db["attendance"]
timetables_collection = mongo_db["timetables"]
day_overrides_collection = mongo_db["day_overrides"]
friend_requests_collection = mongo_db["friendRequests"]
group_join_requests_collection = mongo_db["groupJoinRequests"]
otp_requests_collection = mongo_db["otp_requests"]
presence_collection = mongo_db["presence"]


# OTP expiry cleanup
otp_requests_collection.create_index([("expiresAt", ASCENDING)], expireAfterSeconds=0)

# Message dedupe (conversationId + senderId + clientMessageId)
messages_collection.create_index(
    [("conversationId", ASCENDING), ("senderId", ASCENDING), ("clientMessageId", ASCENDING)],
    sparse=True,
)

# Presence lookups
presence_collection.create_index([("userId", ASCENDING)], unique=True)
