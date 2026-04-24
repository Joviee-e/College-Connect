export interface User {
  id: string
  name: string
  avatar: string
  status: "online" | "offline" | "away"
  username?: string
  college?: string
  bio?: string
}

export interface Message {
  id: string
  userId: string
  content: string
  timestamp: Date
  type: "text" | "file"
  fileUrl?: string
}

export interface Group {
  id: string
  name: string
  icon: string
  memberCount: number
  unreadCount?: number
}

export interface FileItem {
  id: string
  name: string
  type: "pdf" | "docx" | "pptx"
  size: string
  uploadedBy: string
  uploadedAt: Date
  url: string
}

export interface DirectMessage {
  id: string
  userId: string
  content: string
  timestamp: Date
  type: "text" | "file"
  fileUrl?: string
}

export interface Friend {
  id: string
  name: string
  avatar: string
  status: "online" | "offline" | "away"
  username: string
  lastMessage?: string
  unreadCount?: number
}

export interface PublicNote {
  id: string
  title: string
  description: string
  type: "pdf" | "docx" | "pptx"
  size: string
  uploadedBy: string
  uploaderName: string
  uploaderAvatar: string
  uploadedAt: Date
  url: string
  tags?: string[]
}

export interface Club {
  id: string
  name: string
  description: string
  banner: string
  logo: string
  memberCount: number
  category: string
  summary: string
}

export interface ArchiveNote {
  id: string
  title: string
  description: string
  type: "pdf" | "docx" | "pptx"
  size: string
  uploadedBy: string
  uploaderName: string
  uploaderAvatar: string
  uploadedAt: Date
  url: string
  tags: string[]
  year: string
  subject: string
  department: string
  verified: boolean
  verifiedBy?: string
  verifiedAt?: Date
}

export interface PendingNote {
  id: string
  title: string
  description: string
  type: "pdf" | "docx" | "pptx"
  size: string
  uploadedBy: string
  uploaderName: string
  uploaderAvatar: string
  uploadedAt: Date
  url: string
  tags: string[]
  year: string
  subject: string
  department: string
}

export const currentUser: User = {
  id: "user-1",
  name: "Alex Chen",
  avatar: "/student-avatar.png",
  status: "online",
  username: "alexchen",
  college: "MIT",
  bio: "Computer Science major, passionate about AI and web development",
}

export const users: User[] = [
  currentUser,
  {
    id: "user-2",
    name: "Sarah Johnson",
    avatar: "/diverse-female-student.png",
    status: "online",
    username: "sarahj",
    college: "Stanford",
    bio: "Math enthusiast and problem solver",
  },
  {
    id: "user-3",
    name: "Mike Torres",
    avatar: "/male-student-studying.png",
    status: "away",
    username: "miket",
    college: "Berkeley",
    bio: "Physics major, love teaching and helping others",
  },
  {
    id: "user-4",
    name: "Emma Wilson",
    avatar: "/diverse-student-profiles.png",
    status: "offline",
    username: "emmaw",
    bio: "History buff and avid reader",
  },
]

export const groups: Group[] = [
  {
    id: "group-1",
    name: "CS 101 Study Group",
    icon: "💻",
    memberCount: 12,
    unreadCount: 3,
  },
  {
    id: "group-2",
    name: "Math Project Team",
    icon: "📐",
    memberCount: 5,
  },
  {
    id: "group-3",
    name: "Physics Lab Partners",
    icon: "⚛️",
    memberCount: 8,
    unreadCount: 1,
  },
  {
    id: "group-4",
    name: "History Essay Group",
    icon: "📚",
    memberCount: 6,
  },
]

export const messages: Message[] = [
  {
    id: "msg-1",
    userId: "user-2",
    content: "Hey everyone! Did anyone finish the assignment yet?",
    timestamp: new Date(Date.now() - 3600000),
    type: "text",
  },
  {
    id: "msg-2",
    userId: "user-1",
    content: "I'm about halfway through. The last problem is tricky!",
    timestamp: new Date(Date.now() - 3000000),
    type: "text",
  },
  {
    id: "msg-3",
    userId: "user-3",
    content: "I uploaded my notes from the lecture. Check the Files tab!",
    timestamp: new Date(Date.now() - 2400000),
    type: "text",
  },
  {
    id: "msg-4",
    userId: "user-2",
    content: "Thanks Mike! That helps a lot.",
    timestamp: new Date(Date.now() - 1800000),
    type: "text",
  },
  {
    id: "msg-5",
    userId: "user-1",
    content: "Should we schedule a study session this weekend?",
    timestamp: new Date(Date.now() - 600000),
    type: "text",
  },
]

export const files: FileItem[] = [
  {
    id: "file-1",
    name: "Lecture_Notes_Week5.pdf",
    type: "pdf",
    size: "2.4 MB",
    uploadedBy: "Mike Torres",
    uploadedAt: new Date(Date.now() - 86400000),
    url: "#",
  },
  {
    id: "file-2",
    name: "Project_Proposal.docx",
    type: "docx",
    size: "1.1 MB",
    uploadedBy: "Sarah Johnson",
    uploadedAt: new Date(Date.now() - 172800000),
    url: "#",
  },
  {
    id: "file-3",
    name: "Presentation_Draft.pptx",
    type: "pptx",
    size: "5.8 MB",
    uploadedBy: "Alex Chen",
    uploadedAt: new Date(Date.now() - 259200000),
    url: "#",
  },
  {
    id: "file-4",
    name: "Study_Guide.pdf",
    type: "pdf",
    size: "890 KB",
    uploadedBy: "Emma Wilson",
    uploadedAt: new Date(Date.now() - 345600000),
    url: "#",
  },
]

export const friends: Friend[] = [
  {
    id: "user-2",
    name: "Sarah Johnson",
    avatar: "/diverse-female-student.png",
    status: "online",
    username: "sarahj",
    lastMessage: "Thanks for the notes!",
    unreadCount: 2,
  },
  {
    id: "user-3",
    name: "Mike Torres",
    avatar: "/male-student-studying.png",
    status: "away",
    username: "miket",
    lastMessage: "See you at the study session",
  },
  {
    id: "user-4",
    name: "Emma Wilson",
    avatar: "/diverse-student-profiles.png",
    status: "offline",
    username: "emmaw",
    lastMessage: "Good luck on the exam!",
  },
]

export const directMessages: Record<string, DirectMessage[]> = {
  "user-2": [
    {
      id: "dm-1",
      userId: "user-2",
      content: "Hey! Did you understand the last lecture?",
      timestamp: new Date(Date.now() - 7200000),
      type: "text",
    },
    {
      id: "dm-2",
      userId: "user-1",
      content: "Yeah, mostly. The recursion part was a bit tricky though.",
      timestamp: new Date(Date.now() - 7000000),
      type: "text",
    },
    {
      id: "dm-3",
      userId: "user-2",
      content: "Thanks for the notes!",
      timestamp: new Date(Date.now() - 3600000),
      type: "text",
    },
  ],
  "user-3": [
    {
      id: "dm-4",
      userId: "user-3",
      content: "Want to grab coffee before the exam?",
      timestamp: new Date(Date.now() - 86400000),
      type: "text",
    },
    {
      id: "dm-5",
      userId: "user-1",
      content: "How about 2pm at the library cafe?",
      timestamp: new Date(Date.now() - 86400000),
      type: "text",
    },
    {
      id: "dm-6",
      userId: "user-3",
      content: "See you at the study session",
      timestamp: new Date(Date.now() - 43200000),
      type: "text",
    },
  ],
  "user-4": [
    {
      id: "dm-7",
      userId: "user-4",
      content: "Good luck on the exam!",
      timestamp: new Date(Date.now() - 172800000),
      type: "text",
    },
  ],
}

export const publicNotes: PublicNote[] = [
  {
    id: "pnote-1",
    title: "Introduction to Machine Learning",
    description:
      "Comprehensive notes covering supervised and unsupervised learning, neural networks, and practical applications.",
    type: "pdf",
    size: "3.2 MB",
    uploadedBy: "user-2",
    uploaderName: "Sarah Johnson",
    uploaderAvatar: "/diverse-female-student.png",
    uploadedAt: new Date(Date.now() - 86400000),
    url: "#",
    tags: ["AI", "Machine Learning", "CS"],
  },
  {
    id: "pnote-2",
    title: "Calculus II Study Guide",
    description: "Complete study guide for Calculus II including integration techniques, series, and applications.",
    type: "pdf",
    size: "2.8 MB",
    uploadedBy: "user-3",
    uploaderName: "Mike Torres",
    uploaderAvatar: "/male-student-studying.png",
    uploadedAt: new Date(Date.now() - 172800000),
    url: "#",
    tags: ["Math", "Calculus"],
  },
  {
    id: "pnote-3",
    title: "Data Structures Presentation",
    description: "Visual presentation covering arrays, linked lists, trees, graphs, and their time complexities.",
    type: "pptx",
    size: "4.5 MB",
    uploadedBy: "user-4",
    uploaderName: "Emma Wilson",
    uploaderAvatar: "/diverse-student-profiles.png",
    uploadedAt: new Date(Date.now() - 259200000),
    url: "#",
    tags: ["CS", "Data Structures"],
  },
  {
    id: "pnote-4",
    title: "Organic Chemistry Lab Report",
    description: "Detailed lab report on synthesis reactions with experimental procedures and results analysis.",
    type: "docx",
    size: "1.9 MB",
    uploadedBy: "user-2",
    uploaderName: "Sarah Johnson",
    uploaderAvatar: "/diverse-female-student.png",
    uploadedAt: new Date(Date.now() - 345600000),
    url: "#",
    tags: ["Chemistry", "Lab"],
  },
  {
    id: "pnote-5",
    title: "World History Timeline",
    description: "Interactive timeline covering major historical events from ancient civilizations to modern era.",
    type: "pptx",
    size: "6.1 MB",
    uploadedBy: "user-4",
    uploaderName: "Emma Wilson",
    uploaderAvatar: "/diverse-student-profiles.png",
    uploadedAt: new Date(Date.now() - 432000000),
    url: "#",
    tags: ["History"],
  },
  {
    id: "pnote-6",
    title: "Python Programming Basics",
    description:
      "Beginner-friendly guide to Python covering syntax, data types, functions, and object-oriented programming.",
    type: "pdf",
    size: "2.1 MB",
    uploadedBy: "user-3",
    uploaderName: "Mike Torres",
    uploaderAvatar: "/male-student-studying.png",
    uploadedAt: new Date(Date.now() - 518400000),
    url: "#",
    tags: ["Programming", "Python"],
  },
]

export const clubs: Club[] = [
  {
    id: "club-1",
    name: "Artificial Intelligence and Deep Learning Club",
    description: "Learn, build, and collaborate on exciting tech projects. Weekly coding sessions and hackathons.",
    banner: "/aidlbanner.jpg",
    logo: "/aidl1.png",
    memberCount: 127,
    category: "Technology",
    summary:
    "The AI & Deep Learning Club at our college is a community for students passionate about artificial intelligence and emerging technologies. We explore how machines learn, think, and make decisions using real-world data. Members learn the fundamentals of programming, machine learning, and neural networks. The club conducts hands-on workshops, coding sessions, and project-building activities. We work on exciting projects like chatbots, image recognition, and smart automation systems. Students gain practical experience with modern AI tools and frameworks. We also discuss ethical AI, innovation, and the future impact of intelligent systems. Guest talks and competitions help enhance both technical and problem-solving skills. The club encourages teamwork, creativity, and critical thinking. Together, we innovate, experiment, and shape the future with AI.",

  },
  {
    id: "club-2",
    name: "Agnels Robotics Club",
    description: "Design and build autonomous robots. Compete in national robotics competitions.",
    banner: "/arcbanner.jpg",
    logo: "/arc.png",
    memberCount: 89,
    category: "Engineering",
    summary:
    "The Agnel Robotics Club is a dynamic platform for students passionate about robotics, automation, and innovation. We design, build, and program robots to solve real-world challenges. Members learn essential skills in electronics, mechanical design, and coding. The club conducts hands-on workshops, training sessions, and exciting build projects. We participate in competitions and technical events to test our creativity and teamwork. Students gain practical experience with sensors, microcontrollers, and robotic systems. We encourage problem-solving, critical thinking, and collaboration. The club fosters innovation by turning ideas into functional prototypes. Through continuous learning and experimentation, members develop confidence and technical expertise. Together, we engineer intelligent machines and shape the future of robotics.",

  },
  {
    id: "club-3",
    name: "Rhythm FCRIT",
    description: "Sharpen your rhythm and unleash your creativity through the power of music.",
    banner: "/rhythmbanner.jpg",
    logo: "/rhythm.png",
    memberCount: 67,
    category: "Music",
    summary:
    "The Rhythm Club is a vibrant community for students who share a passion for music, beats, and performance. We explore different styles of rhythm through instruments, vocals, and creative collaborations. Members develop their timing, coordination, and musical expression through regular practice sessions. The club conducts jam sessions, workshops, and live performances to enhance stage confidence. Students learn the fundamentals of rhythm, tempo, and musical harmony. We encourage creativity by experimenting with new sounds and fusion styles. The club fosters teamwork as members perform and create music together. Participation helps build confidence, discipline, and artistic skills. We celebrate talent and provide a platform for students to showcase their musical abilities. Together, we create energy, express emotions, and let the rhythm bring us together.",

  },
  {
    id: "club-4",
    name: "Aero FCRIT",
    description: "Innovation in our minds, precision in our hands, the sky as our limit.",
    banner: "/aerobanner.jpg",
    logo: "/aero.png",
    memberCount: 124,
    category: "Engineering",
    summary:
    "The Aero F.C.R.I.T Club is a platform for students passionate about aviation, aeromodelling, and drone technology. We design, build, and test aircraft models and unmanned aerial vehicles. Members learn the fundamentals of aerodynamics, propulsion systems, and flight mechanics. The club conducts hands-on workshops, simulation training, and practical build sessions. Students gain experience in CAD design, fabrication, and flight control systems. We encourage innovation through research, experimentation, and technical projects. Participation in competitions and technical events strengthens teamwork and problem-solving skills. The club fosters creativity, precision, and engineering excellence. Through continuous learning and real-world application, members develop strong technical foundations. Together, we turn ideas into flight and push the boundaries of aerospace innovation.",

  },
  {
    id: "club-5",
    name: "GreenClub FCRIT",
    description: "Make a difference through sustainability initiatives and environmental awareness campaigns.",
    banner: "/environment-banner.jpg",
    logo: "/eco.png",
    memberCount: 98,
    category: "Social Impact",
     summary:
    "The Green Club FCRIT is a student-led initiative dedicated to promoting environmental awareness and sustainable living on campus. We organize tree plantation drives, cleanliness campaigns, and eco-friendly activities. Members learn about climate change, conservation, and responsible resource management. The club conducts workshops and awareness programs to encourage sustainable habits. We actively participate in recycling projects and waste reduction initiatives. Students collaborate to create innovative solutions for environmental challenges. The club fosters leadership, teamwork, and social responsibility. Through community outreach programs, we inspire others to protect and preserve nature. Participation helps members develop a deeper connection with the environment. Together, we strive to build a greener, cleaner, and more sustainable future.",

    
  },
]

export const archiveNotes: ArchiveNote[] = [
  {
    id: "archive-1",
    title: "Advanced Algorithms - Complete Course Notes",
    description:
      "Comprehensive notes covering sorting, searching, graph algorithms, dynamic programming, and complexity analysis.",
    type: "pdf",
    size: "5.2 MB",
    uploadedBy: "teacher-1",
    uploaderName: "Dr. Robert Smith",
    uploaderAvatar: "/diverse-professor-lecturing.png",
    uploadedAt: new Date(Date.now() - 604800000),
    url: "#",
    tags: ["Algorithms", "Data Structures", "Theory"],
    year: "2024",
    subject: "Computer Science",
    department: "CS",
    verified: true,
    verifiedBy: "Dr. Robert Smith",
    verifiedAt: new Date(Date.now() - 604800000),
  },
  {
    id: "archive-2",
    title: "Linear Algebra - Lecture Slides",
    description:
      "Complete set of lecture slides covering vector spaces, matrices, eigenvalues, and linear transformations.",
    type: "pptx",
    size: "8.7 MB",
    uploadedBy: "teacher-2",
    uploaderName: "Prof. Maria Garcia",
    uploaderAvatar: "/female-professor.png",
    uploadedAt: new Date(Date.now() - 1209600000),
    url: "#",
    tags: ["Linear Algebra", "Mathematics", "Vectors"],
    year: "2024",
    subject: "Mathematics",
    department: "MATH",
    verified: true,
    verifiedBy: "Prof. Maria Garcia",
    verifiedAt: new Date(Date.now() - 1209600000),
  },
  {
    id: "archive-3",
    title: "Quantum Mechanics - Problem Sets with Solutions",
    description:
      "Collection of problem sets with detailed solutions covering wave functions, operators, and quantum states.",
    type: "pdf",
    size: "3.9 MB",
    uploadedBy: "teacher-3",
    uploaderName: "Dr. James Chen",
    uploaderAvatar: "/asian-professor.png",
    uploadedAt: new Date(Date.now() - 1814400000),
    url: "#",
    tags: ["Quantum Mechanics", "Physics", "Problem Sets"],
    year: "2024",
    subject: "Physics",
    department: "PHYS",
    verified: true,
    verifiedBy: "Dr. James Chen",
    verifiedAt: new Date(Date.now() - 1814400000),
  },
  {
    id: "archive-4",
    title: "Organic Chemistry - Lab Manual",
    description: "Complete lab manual with experimental procedures, safety guidelines, and analysis techniques.",
    type: "pdf",
    size: "6.4 MB",
    uploadedBy: "teacher-4",
    uploaderName: "Dr. Emily Johnson",
    uploaderAvatar: "/chemistry-professor.jpg",
    uploadedAt: new Date(Date.now() - 2419200000),
    url: "#",
    tags: ["Organic Chemistry", "Lab", "Experiments"],
    year: "2024",
    subject: "Chemistry",
    department: "CHEM",
    verified: true,
    verifiedBy: "Dr. Emily Johnson",
    verifiedAt: new Date(Date.now() - 2419200000),
  },
  {
    id: "archive-5",
    title: "Database Systems - SQL Tutorial",
    description: "Comprehensive SQL tutorial covering queries, joins, transactions, and database design principles.",
    type: "pdf",
    size: "2.8 MB",
    uploadedBy: "teacher-1",
    uploaderName: "Dr. Robert Smith",
    uploaderAvatar: "/diverse-professor-lecturing.png",
    uploadedAt: new Date(Date.now() - 3024000000),
    url: "#",
    tags: ["SQL", "Databases", "Tutorial"],
    year: "2023",
    subject: "Computer Science",
    department: "CS",
    verified: true,
    verifiedBy: "Dr. Robert Smith",
    verifiedAt: new Date(Date.now() - 3024000000),
  },
]

export const pendingNotes: PendingNote[] = [
  {
    id: "pending-1",
    title: "Machine Learning Fundamentals",
    description: "Introduction to ML concepts including supervised learning, neural networks, and model evaluation.",
    type: "pdf",
    size: "4.1 MB",
    uploadedBy: "user-2",
    uploaderName: "Sarah Johnson",
    uploaderAvatar: "/diverse-female-student.png",
    uploadedAt: new Date(Date.now() - 86400000),
    url: "#",
    tags: ["Machine Learning", "AI", "Neural Networks"],
    year: "2024",
    subject: "Computer Science",
    department: "CS",
  },
  {
    id: "pending-2",
    title: "Calculus III - Integration Techniques",
    description: "Advanced integration methods including substitution, integration by parts, and partial fractions.",
    type: "pdf",
    size: "2.3 MB",
    uploadedBy: "user-3",
    uploaderName: "Mike Torres",
    uploaderAvatar: "/male-student-studying.png",
    uploadedAt: new Date(Date.now() - 172800000),
    url: "#",
    tags: ["Calculus", "Integration", "Mathematics"],
    year: "2024",
    subject: "Mathematics",
    department: "MATH",
  },
]
