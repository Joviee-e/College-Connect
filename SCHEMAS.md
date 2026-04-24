# Complete Database Schemas - Collage Connect

This document outlines all Firestore collections, document structures, and TypeScript/Python interfaces used throughout the application.

---

## 📋 Table of Contents

1. [Core Collections](#core-collections)
2. [Messaging & Conversations](#messaging--conversations)
3. [Groups & Communities](#groups--communities)
4. [Resources & Archives](#resources--archives)
5. [Attendance & Timetables](#attendance--timetables)
6. [Social Features](#social-features)
7. [TypeScript Interfaces](#typescript-interfaces)
8. [Python Data Models](#python-data-models)

---

## Core Collections

### Collection: `users/{uid}`

Core user profile document. Every registered user has a document with this structure.

```firestore
{
  uid: String,                      // Firebase Auth UID (auto-generated)
  email: String,                    // College email (e.g., 1024123@comp.fcrit.ac.in)
  name: String,                     // User's full name
  role: "student" | "teacher" | "admin",
  department?: String,              // e.g., "COMP", "MECH", "ELEC"
  year?: String | Number,           // Academic year (for students)
  bio?: String,                     // User bio
  avatar?: String,                  // Avatar URL
  subjects?: String[],              // For teachers: list of subject codes
  canVerify?: Boolean,              // Whether user can verify resources (teacher/admin)
  profileComplete?: Boolean,        // Whether teacher setup is done
  
  // Friends list
  friends?: String[],               // Array of accepted friend UIDs
  
  // Groups
  groups?: String[],                // Array of group IDs user belongs to
  
  // Social
  createdAt: Timestamp,
  updatedAt?: Timestamp,
}
```

**Example Document:**
```json
{
  "uid": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "email": "1024159@comp.fcrit.ac.in",
  "name": "Joshua",
  "role": "student",
  "department": "COMP",
  "year": "3",
  "avatar": "https://...",
  "friends": ["MEDzoGaHoBULh00h7lq8l5BoYnl2"],
  "groups": ["group123", "group456"],
  "createdAt": 2025-01-15T10:30:00Z,
  "updatedAt": 2025-02-20T15:45:00Z
}
```

**Indexes Recommended:**
- `role` (ascending)
- `department` (ascending)
- `createdAt` (descending)

---

### Collection: `otp_requests/{email}`

Temporary OTP storage for email verification during authentication.

```firestore
{
  email: String,                    // Email address (document ID)
  otp: String,                      // Generated OTP code
  role: "student" | "teacher",
  expiresAt: Timestamp,             // When OTP expires
  createdAt?: Timestamp,
}
```

**Example Document:**
```json
{
  "email": "1024159@comp.fcrit.ac.in",
  "otp": "582491",
  "role": "student",
  "expiresAt": 2025-02-22T16:35:00Z
}
```

**Notes:**
- OTP automatically expires after 10 minutes
- Email is document ID (not stored redundantly)
- Cleaned up via Cloud Functions on expiry

---

## Messaging & Conversations

### Collection: `conversations/{conversationId}`

Stores metadata for one-to-one direct messages.

```firestore
{
  conversationId: String,           // Format: "userA_userB" (sorted alphabetically)
  participants: String[],           // [userA_uid, userB_uid] - always sorted
  lastMessage: String | null,       // Most recent message text
  lastMessageTime: Timestamp | null,// When last message was sent
  createdAt: Timestamp,
  updatedAt: Timestamp,
}
```

**Example Document:**
```json
{
  "participants": ["GQluzH1YZHPDwxN2Tgcx3LpdeVW2", "MEDzoGaHoBULh00h7lq8l5BoYnl2"],
  "lastMessage": "See you tomorrow!",
  "lastMessageTime": 2025-02-22T14:30:00Z,
  "createdAt": 2025-01-15T10:00:00Z,
  "updatedAt": 2025-02-22T14:30:00Z
}
```

**Key Points:**
- `conversationId` is deterministic: `${Math.min(userA, userB)}_${Math.max(userA, userB)}`
- Participants always stored in sorted order for consistency
- Last message synced via Cloud Function (`updateConversationLastMessage`)

**Indexes Recommended:**
- `participants` (array-contains)
- `updatedAt` (descending)

---

### Collection: `messages/{messageId}`

Individual messages in conversations.

```firestore
{
  messageId: String,                // Auto-generated Firestore ID
  conversationId: String,           // Reference to parent conversation
  senderId: String,                 // UID of sender
  receiverId: String,               // UID of receiver
  text: String,                     // Message content (max 5000 chars)
  status: "sent" | "delivered" | "seen",
  clientMessageId: String,          // UUID v4 from client (deduplication key)
  createdAt: Timestamp,
  isDeleted?: Boolean,              // Soft delete flag
  
  // Optional attachment
  attachment?: {
    name: String,                   // Filename
    type: String,                   // MIME type
    url?: String,                   // Firebase Storage URL
    data?: String,                  // Base64 (legacy, deprecated)
  }
}
```

**Example Document:**
```json
{
  "conversationId": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2_MEDzoGaHoBULh00h7lq8l5BoYnl2",
  "senderId": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "receiverId": "MEDzoGaHoBULh00h7lq8l5BoYnl2",
  "text": "Hey! Did you finish the assignment?",
  "status": "seen",
  "clientMessageId": "550e8400-e29b-41d4-a716-446655440000",
  "createdAt": 2025-02-22T14:25:00Z,
  "isDeleted": false
}
```

**Status Lifecycle:**
1. `sent` - Message written to Firestore (client-side)
2. `delivered` - Receiver's device confirmed receipt
3. `seen` - Receiver opened conversation and read message

**Deduplication:**
- Query with `conversationId + senderId + clientMessageId`
- If exists, return existing message (idempotent)
- Prevents duplicate messages on network retry

**Indexes Recommended:**
- `conversationId, createdAt` (compound, ascending)
- `senderId, createdAt` (compound, descending)

---

## Groups & Communities

### Collection: `groups/{groupId}`

Stores group metadata and member information.

```firestore
{
  groupId: String,                  // Auto-generated Firestore ID (document ID)
  name: String,                     // Group name (required)
  description?: String,             // Group description
  icon?: String,                    // Emoji or icon (default "👥")
  isPublic: Boolean,                // Public vs. private group
  department?: String,              // Associated department
  
  // Membership
  createdBy: String,                // Creator's UID
  admins: String[],                 // Admin UIDs
  members: String[],                // All member UIDs
  
  // Group chat
  lastMessageTime?: Timestamp,       // For sorting in UI
  lastMessageAt?: Timestamp,         // Duplicate tracking (to be consolidated)
  lastReadBy?: {                    // Last read timestamp per user
    [uid: String]: Timestamp,
  }
  
  createdAt: Timestamp,
  updatedAt?: Timestamp,
}
```

**Example Document:**
```json
{
  "name": "CS 301 - Data Structures",
  "description": "Study group for DSA course",
  "icon": "📚",
  "isPublic": true,
  "department": "COMP",
  "createdBy": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "admins": ["GQluzH1YZHPDwxN2Tgcx3LpdeVW2"],
  "members": ["GQluzH1YZHPDwxN2Tgcx3LpdeVW2", "MEDzoGaHoBULh00h7lq8l5BoYnl2", "f75bxkg6b8fw5JOEC1TvIsEuyAs2"],
  "lastMessageTime": 2025-02-22T14:30:00Z,
  "lastReadBy": {
    "GQluzH1YZHPDwxN2Tgcx3LpdeVW2": 2025-02-22T14:35:00Z,
    "MEDzoGaHoBULh00h7lq8l5BoYnl2": 2025-02-22T13:00:00Z
  },
  "createdAt": 2025-01-10T09:00:00Z
}
```

**Indexes Recommended:**
- `isPublic, createdAt` (compound, descending on createdAt)
- `department, isPublic` (compound)

---

### Collection: `group_messages/{messageId}`

Messages posted in group chats.

```firestore
{
  messageId: String,                // Auto-generated Firestore ID
  groupId: String,                  // Parent group reference
  senderId: String,                 // Message sender's UID
  text: String,                     // Message content
  clientMessageId: String,          // UUID for deduplication
  
  // Optional attachment
  attachment?: {
    name: String,
    type: String,
    url?: String,
  }
  
  createdAt: Timestamp,
  isDeleted?: Boolean,
}
```

**Example Document:**
```json
{
  "groupId": "group123",
  "senderId": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "text": "Can someone explain the merge sort algorithm?",
  "clientMessageId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "createdAt": 2025-02-22T10:15:00Z
}
```

**Indexes Recommended:**
- `groupId, createdAt` (compound, ascending)

---

### Collection: `groupJoinRequests/{requestId}`

Join request documents for private groups.

```firestore
{
  requestId: String,                // Auto-generated ID
  groupId: String,                  // Target group
  sender: String,                   // User requesting to join
  status: "pending" | "accepted" | "rejected",
  createdAt: Timestamp,
  respondedAt?: Timestamp,
  respondedBy?: String,             // Admin who approved/rejected
}
```

**Example Document:**
```json
{
  "groupId": "group456",
  "sender": "f75bxkg6b8fw5JOEC1TvIsEuyAs2",
  "status": "pending",
  "createdAt": 2025-02-22T12:00:00Z
}
```

**Indexes Recommended:**
- `groupId, status` (compound)
- `sender, status` (compound)

---

## Resources & Archives

### Collection: `resources/{resourceId}`

Educational resources (notes, PDFs, presentations, etc.).

```firestore
{
  resourceId: String,               // Auto-generated UUID
  
  // Metadata
  title: String,                    // Resource title
  subject: String,                  // Subject code (e.g., "DSA", "DBMS")
  semester?: Number,                // Academic semester
  description?: String,
  department?: String,              // Department code
  tags?: String[],                  // Searchable tags
  
  // File info
  filePath: String,                 // Local path or remote URL
  fileName: String,                 // Original filename
  
  // Upload/Verification
  uploadedBy: String,               // Uploader's UID
  createdAt: Timestamp,
  
  status: "pending" | "verified" | "rejected",
  verifiedBy?: String,              // Verifier's UID (teacher/admin)
  verifiedAt?: Timestamp,
  rejectedBy?: String,
  rejectedAt?: Timestamp,
  
  // Metadata for display
  year?: String,                    // Year of upload
}
```

**Example Document:**
```json
{
  "title": "Data Structures Complete Guide",
  "subject": "DSA",
  "semester": 3,
  "description": "Comprehensive guide covering arrays, linked lists, trees, and graphs",
  "department": "COMP",
  "tags": ["data-structures", "algorithms", "study-guide"],
  "filePath": "uploads/550e8400-e29b-41d4-a716-446655440000/DSA_Guide.pdf",
  "fileName": "DSA_Guide.pdf",
  "uploadedBy": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "status": "verified",
  "verifiedBy": "hJpsYrD5xmfvUB9m1MghHePnFZM2",
  "verifiedAt": 2025-02-20T10:00:00Z,
  "createdAt": 2025-02-15T14:30:00Z,
  "year": "2025"
}
```

**File Storage:**
- Local uploads: `uploads/{resourceId}/{filename}`
- Remote storage: Full URL (Cloudinary, Supabase, Firebase Storage)

**Indexes Recommended:**
- `status, createdAt` (compound, descending on createdAt)
- `subject, status` (compound)
- `department, status` (compound)
- `uploadedBy, status` (compound)

---

## Attendance & Timetables

### Collection: `attendance/{recordId}`

Attendance records for tracking class presence.

```firestore
{
  recordId: String,                 // Auto-generated ID
  userId: String,                   // Student's UID
  date: String,                     // ISO date (YYYY-MM-DD)
  startTime: String,                // HH:MM format
  endTime: String,                  // HH:MM format
  status: "present" | "absent" | "late" | "substituted" | "extra",
  subject?: String,
  markedAt?: Timestamp,
  markedBy?: String,                // Teacher who marked attendance
  notes?: String,
  isOverridden?: Boolean,           // Manual override flag
  overriddenAt?: Timestamp,
  overriddenBy?: String,
}
```

**Example Document:**
```json
{
  "userId": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "date": "2025-02-22",
  "startTime": "10:00",
  "endTime": "11:00",
  "status": "present",
  "subject": "DSA",
  "markedAt": 2025-02-22T11:05:00Z,
  "markedBy": "hJpsYrD5xmfvUB9m1MghHePnFZM2"
}
```

**Indexes Recommended:**
- `userId, date` (compound)
- `date, status` (compound)

---

### Collection: `timetables/{userId}`

Student/teacher timetable configuration.

```firestore
{
  userId: String,                   // Document ID = user's UID
  days: {
    [dayName: String]: {            // "Monday", "Tuesday", etc.
      periods: Array<{
        periodNumber: Number,       // 1, 2, 3, ...
        subject: String,            // Subject code
        startTime: String,          // HH:MM
        endTime: String,
        room?: String,
        instructor?: String,
      }>
    }
  },
  createdAt?: Timestamp,
  updatedAt?: Timestamp,
}
```

**Example Document:**
```json
{
  "userId": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "days": {
    "Monday": {
      "periods": [
        {
          "periodNumber": 1,
          "subject": "DSA",
          "startTime": "10:00",
          "endTime": "11:00",
          "room": "A-101"
        },
        {
          "periodNumber": 2,
          "subject": "DBMS",
          "startTime": "11:00",
          "endTime": "12:00",
          "room": "A-102"
        }
      ]
    },
    "Tuesday": { ... }
  },
  "updatedAt": 2025-02-20T15:30:00Z
}
```

---

### Collection: `day_overrides/{userId}`

Override timetable for specific dates.

```firestore
{
  userId: String,                   // Document ID
  overrides: {
    [dateString: String]: {         // "2025-02-22"
      periods?: Array<{
        periodNumber: Number,
        subject: String,
        startTime: String,
        endTime: String,
        room?: String,
      }>,
      isHoliday?: Boolean,          // No classes on this day
      isCurricular?: Boolean,
    }
  },
  createdAt?: Timestamp,
  updatedAt?: Timestamp,
}
```

---

## Social Features

### Collection: `friendRequests/{requestId}`

Friend request tracking.

```firestore
{
  requestId: String,                // Auto-generated ID
  sender: String,                   // Requester's UID
  receiver: String,                 // Recipient's UID
  status: "pending" | "accepted" | "rejected",
  createdAt: Timestamp,
  respondedAt?: Timestamp,
}
```

**Example Document:**
```json
{
  "sender": "GQluzH1YZHPDwxN2Tgcx3LpdeVW2",
  "receiver": "MEDzoGaHoBULh00h7lq8l5BoYnl2",
  "status": "pending",
  "createdAt": 2025-02-22T10:00:00Z
}
```

**Indexes Recommended:**
- `receiver, status` (compound)
- `sender, status` (compound)

---

### Collection: `presence/{userId}` (Realtime Database)

Real-time online/offline status (stored in Firebase Realtime Database, not Firestore).

```javascript
// Path: /status/{userId}
{
  state: "online" | "offline",
  lastChanged: "2025-02-22T14:30:00.000Z" // ISO timestamp
}
```

**Example Data:**
```json
{
  "state": "online",
  "lastChanged": "2025-02-22T14:35:00.000Z"
}
```

**Notes:**
- Data lives in Realtime Database for instant updates
- Uses `onDisconnect()` to set `offline` on connection drop
- Synced to Firestore `conversations` as `otherUserPresence`

---

## TypeScript Interfaces

### Frontend: Messages & Conversations

```typescript
// services/firebase-messaging.ts

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  text: string;
  status: "sent" | "delivered" | "seen";
  clientMessageId: string;
  createdAt: Timestamp;
  isDeleted?: boolean;
  attachment?: {
    name: string;
    type: string;
    data?: string; // Base64 (legacy)
    url?: string;  // Firebase Storage URL (new)
  };
}

export interface Conversation {
  id: string;
  participants: string[];
  lastMessage: string | null;
  lastMessageTime: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  otherParticipantId?: string;
  otherUserPresence?: "online" | "offline";
}

export interface UserPresence {
  state: "online" | "offline";
  lastChanged: string;
}
```

### Frontend: User Profile

```typescript
// services/auth-api.ts

export interface PublicUserProfile {
  uid: string;
  name: string;
  email?: string;
  role: "student" | "teacher" | "admin";
  department?: string;
  year?: string;
  bio?: string;
  avatar?: string;
  createdAt?: any;
}
```

### Frontend: Data Models

```typescript
// lib/dummy-data.ts

export interface User {
  id: string;
  name: string;
  avatar: string;
  status: "online" | "offline" | "away";
  username?: string;
  college?: string;
  bio?: string;
}

export interface Message {
  id: string;
  userId: string;
  content: string;
  timestamp: Date;
  type: "text" | "file";
  fileUrl?: string;
}

export interface Group {
  id: string;
  name: string;
  icon: string;
  memberCount: number;
  unreadCount?: number;
}

export interface FileItem {
  id: string;
  name: string;
  type: "pdf" | "docx" | "pptx";
  size: string;
  uploadedBy: string;
  uploadedAt: Date;
  url: string;
}

export interface ArchiveNote {
  id: string;
  title: string;
  description: string;
  type: "pdf" | "docx" | "pptx";
  size: string;
  uploadedBy: string;
  uploaderName: string;
  uploaderAvatar: string;
  uploadedAt: Date;
  url: string;
  tags: string[];
  year: string;
  subject: string;
  department: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: Date;
}

export interface PendingNote {
  id: string;
  title: string;
  description: string;
  type: "pdf" | "docx" | "pptx";
  size: string;
  uploadedBy: string;
  uploaderName: string;
  uploaderAvatar: string;
  uploadedAt: Date;
  url: string;
  tags: string[];
  year: string;
  subject: string;
  department: string;
}
```

---

## Python Data Models

### Backend: Messaging Data

```python
# controllers/messaging_controller.py

@dataclass
class ChatMessage:
    id: str
    conversationId: str
    senderId: str
    receiverId: str
    text: str
    status: str  # "sent" | "delivered" | "seen"
    clientMessageId: str
    createdAt: datetime
    isDeleted: Optional[bool] = False
    attachment: Optional[Dict] = None

@dataclass
class Conversation:
    id: str
    participants: List[str]
    lastMessage: Optional[str]
    lastMessageTime: Optional[datetime]
    createdAt: datetime
    updatedAt: datetime
    otherParticipantId: Optional[str] = None
    otherUserPresence: Optional[str] = None
```

### Backend: User & Auth

```python
# controllers/auth_controller.py

class User:
    uid: str
    email: str
    name: str
    role: str  # "student" | "teacher" | "admin"
    department: Optional[str]
    year: Optional[str]
    avatar: Optional[str]
    bio: Optional[str]
    subjects: Optional[List[str]]  # For teachers
    canVerify: Optional[bool]      # For teachers/admins
    profileComplete: Optional[bool] # Setup completion flag
    createdAt: datetime
    updatedAt: Optional[datetime]
```

### Backend: Resources

```python
# controllers/resource_controller.py

class Resource:
    id: str  # UUID
    title: str
    subject: str
    semester: Optional[int]
    description: Optional[str]
    filePath: str  # Local: "uploads/{id}/{filename}"
    fileName: str
    status: str  # "pending" | "verified" | "rejected"
    uploadedBy: str
    createdAt: datetime
    verifiedBy: Optional[str]
    verifiedAt: Optional[datetime]
    rejectedBy: Optional[str]
    rejectedAt: Optional[datetime]
    department: Optional[str]
    tags: Optional[List[str]]
    year: Optional[str]
```

### Backend: Attendance

```python
# services/attendance_service.py

class AttendanceRecord:
    recordId: str
    userId: str
    date: str  # ISO format: "2025-02-22"
    startTime: str  # HH:MM
    endTime: str    # HH:MM
    status: str  # "present" | "absent" | "late" | "substituted" | "extra"
    subject: Optional[str]
    markedAt: Optional[datetime]
    markedBy: Optional[str]
    notes: Optional[str]
    isOverridden: Optional[bool]
    overriddenAt: Optional[datetime]
    overriddenBy: Optional[str]
```

---

## Index Recommendations

### Firestore Composite Indexes

| Collection | Fields | Type |
|-----------|--------|------|
| `users` | `role`, `createdAt` | Ascending, Descending |
| `users` | `department`, `role` | Ascending, Ascending |
| `messages` | `conversationId`, `createdAt` | Ascending, Ascending |
| `messages` | `senderId`, `createdAt` | Ascending, Descending |
| `group_messages` | `groupId`, `createdAt` | Ascending, Ascending |
| `groups` | `isPublic`, `createdAt` | Ascending, Descending |
| `groups` | `department`, `isPublic` | Ascending, Ascending |
| `resources` | `status`, `createdAt` | Ascending, Descending |
| `resources` | `subject`, `status` | Ascending, Ascending |
| `resources` | `department`, `status` | Ascending, Ascending |
| `attendance` | `userId`, `date` | Ascending, Ascending |
| `attendance` | `date`, `status` | Ascending, Ascending |
| `friendRequests` | `receiver`, `status` | Ascending, Ascending |
| `friendRequests` | `sender`, `status` | Ascending, Ascending |
| `groupJoinRequests` | `groupId`, `status` | Ascending, Ascending |

---

## Security Rules Best Practices

```javascript
// firestore.rules

rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    
    // Users: readable by all, writable only by self or admin
    match /users/{userId} {
      allow read: if true;
      allow write: if request.auth.uid == userId || isAdmin();
    }
    
    // Messages: only participants can read/write
    match /messages/{messageId} {
      allow read: if isParticipant(get(/databases/$(database)/documents/messages/$(messageId)));
      allow create: if isParticipant(request.resource.data);
      allow write: if request.auth.uid == resource.data.senderId;
    }
    
    // Conversations: only participants can read
    match /conversations/{conversationId} {
      allow read: if isParticipant(resource.data);
      allow write: if isParticipant(resource.data);
    }
    
    // Groups: members can read, admins can write
    match /groups/{groupId} {
      allow read: if isMember(groupId);
      allow write: if isAdmin(groupId);
    }
    
    // Resources: all can read verified, only creators can write
    match /resources/{resourceId} {
      allow read: if resource.data.status == 'verified' || request.auth.uid == resource.data.uploadedBy;
      allow create: if request.auth != null;
      allow write: if request.auth.uid == resource.data.uploadedBy;
    }
    
    // Helper functions
    function isAdmin() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    function isMember(groupId) {
      return request.auth.uid in get(/databases/$(database)/documents/groups/$(groupId)).data.members;
    }
    
    function isParticipant(document) {
      return request.auth.uid in document.participants;
    }
  }
}
```

---

## Data Flow Diagram

```
Frontend (Next.js)
    ↓
  API Routes (Python/Flask)
    ↓
  Controllers → Services
    ↓
Firestore (Persistent)
  &
Realtime DB (Presence)
    ↓
Cloud Functions (Triggers)
  - updateConversationLastMessage
  - notifyNewMessage
  - cleanupPresence
```

---

## Collections Summary

| Collection | Purpose | Key Fields | Primary Index |
|-----------|---------|-----------|---|
| `users` | User profiles | uid, email, role, department | uid (primary) |
| `conversations` | DM metadata | participants, lastMessage | participants (array-contains) |
| `messages` | Individual messages | conversationId, senderId, createdAt | conversationId + createdAt |
| `groups` | Group info | name, isPublic, members | isPublic + createdAt |
| `group_messages` | Group chat | groupId, senderId, createdAt | groupId + createdAt |
| `groupJoinRequests` | Join requests | groupId, sender, status | groupId + status |
| `resources` | Notes/PDFs | title, status, subject | status + createdAt |
| `attendance` | Attendance records | userId, date, status | userId + date |
| `timetables` | Class schedules | userId (document ID) | userId (primary) |
| `day_overrides` | Schedule overrides | userId, overrides | userId (primary) |
| `friendRequests` | Friend requests | sender, receiver, status | receiver + status |
| `otp_requests` | OTP storage | email, otp, expiresAt | email (primary), expiresAt (TTL) |
| `status` (RTDB) | Online presence | userId, state, lastChanged | userId (primary) |

---

**Last Updated:** February 22, 2026
**Version:** 1.0
