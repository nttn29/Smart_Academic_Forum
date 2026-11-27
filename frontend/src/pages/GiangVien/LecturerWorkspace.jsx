import { apiFetch as fetch } from '../../services/apiFetch.js';
import { useMemo, useState, useEffect } from 'react';
import { BookOpen, CalendarDays, Check, CircleHelp, Download, FileText, Home, MessageCircle, ShieldCheck, Upload, Users } from 'lucide-react';
import Dashboard from './Dashboard';
import LecturerShell from '../../components/GiangVien/LecturerShell';
import LecturerProfileModal from '../../components/GiangVien/LecturerProfileModal';
import LecturerGuideModal from '../../components/GiangVien/LecturerGuideModal';
import { DocumentsPage, QuestionsPage } from './WorkspacePages';
import { Modal } from '../../components/GiangVien/Ui';
import PostDetailModal from '../Student/Modals/PostDetailModal';
import ForumToastList from '../Student/TrangChu/ForumToastList';
import ChatPage from './ChatPage';
import ChatNotificationManager from '../../components/chat/ChatNotificationManager';
import useDirectUnread from '../../components/chat/useDirectUnread';
import CustomSelect from '../../components/common/CustomSelect';

const navItems = [
  { id: 'overview', label: 'Tổng quan', icon: Home },
  { id: 'questions', label: 'Câu hỏi học thuật', icon: CircleHelp },
  { id: 'chat', label: 'Tin nhắn', icon: MessageCircle },
  { id: 'documents', label: 'Kho tài liệu', icon: BookOpen }
];
const modalText = { criteria:['Tiêu chí xác minh','Câu trả lời cần chính xác, có giải thích rõ ràng và phù hợp với nội dung học thuật.',''], feedback:['Yêu cầu chỉnh sửa','Gửi góp ý cụ thể để sinh viên hoàn thiện câu trả lời.','Nội dung góp ý'], announcement:['Tạo thông báo lớp','Thông báo sẽ được gửi đến sinh viên trong lớp.','Tiêu đề thông báo'], discussion:['Phòng thảo luận','Liên kết phòng thảo luận lớp học đã sẵn sàng.',''], message:['Nhắn tin sinh viên','Gửi lời nhắn trực tiếp đến sinh viên.','Nội dung tin nhắn'], 'document-menu':['Tùy chọn tài liệu','Chọn thao tác cho tài liệu này.',''] };
const notificationIcons = { MessageCircle, 'BadgeCheck': ShieldCheck, FileText, Users, CalendarDays, Download };

function mapPostToLecturerQuestion(p) {
  const studentName = p.author?.name || p.authorName || 'Sinh viên';
  const nameParts = studentName.trim().split(/\s+/);
  const initials = nameParts.length >= 2
    ? (nameParts[nameParts.length - 2][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
    : (studentName.slice(0, 2) || 'SV').toUpperCase();

  let subjectName = 'Cấu trúc dữ liệu';
  let color = 'blue';
  const sub = (p.subjectCode || p.subject || '').toUpperCase();
  if (sub.includes('CSDL') || sub.includes('DATA') || sub.includes('DBI') || sub.includes('CƠ SỞ DỮ LIỆU') || sub.includes('CS203')) {
    subjectName = 'Cơ sở dữ liệu';
    color = 'purple';
  } else if (sub.includes('SWE') || sub.includes('SE450') || sub.includes('KỸ THUẬT PHẦN MỀM') || sub.includes('SOFTWARE')) {
    subjectName = 'Kỹ thuật phần mềm';
    color = 'green';
  } else if (sub.includes('TOÁN') || sub.includes('MATH') || sub.includes('CS311') || sub.includes('CẤU TRÚC')) {
    subjectName = 'Cấu trúc dữ liệu';
    color = 'blue';
  } else if (p.subject || p.subjectCode) {
    subjectName = p.subject || p.subjectCode;
    color = p.color || 'blue';
  }

  let timeStr = 'Vừa xong';
  if (p.createdAt) {
    if (typeof p.createdAt === 'string' && (p.createdAt.includes('phút') || p.createdAt.includes('giờ') || p.createdAt.includes('Vừa') || p.createdAt.includes('ngày'))) {
      timeStr = p.createdAt;
    } else {
      const createdDate = new Date(p.createdAt);
      if (!isNaN(createdDate.getTime())) {
        const diffMins = Math.floor((Date.now() - createdDate.getTime()) / (1000 * 60));
        if (diffMins < 1) timeStr = 'Vừa xong';
        else if (diffMins < 60) timeStr = `${diffMins} phút trước`;
        else if (diffMins < 1440) timeStr = `${Math.floor(diffMins / 60)} giờ trước`;
        else timeStr = `${Math.floor(diffMins / 1440)} ngày trước`;
      }
    }
  }

  return {
    id: p.id,
    initials,
    student: studentName,
    subject: subjectName,
    color,
    priority: false,
    title: p.title,
    excerpt: p.content,
    time: timeStr,
    replies: Math.max(Number(p.stats?.comments) || 0, Number(p.commentsCount) || 0, Array.isArray(p.comments) ? p.comments.length : 0),
    status: p.status || 'approved',
    raw: p
  };
}

export default function LecturerWorkspace() {
  const directUnreadCount = useDirectUnread();
  const [page,setPage]=useState(() => new URLSearchParams(window.location.search).get('tab') === 'groups' ? 'chat' : 'overview'),[menuOpen,setMenuOpen]=useState(false),[modal,setModal]=useState(null),[question,setQuestion]=useState(null),[toasts,setToasts]=useState([]),[search,setSearch]=useState(''),[searchOpen,setSearchOpen]=useState(false),[notifOpen,setNotifOpen]=useState(false),[allNotificationsOpen,setAllNotificationsOpen]=useState(false),[noticeList,setNoticeList]=useState([]),[profileOpen,setProfileOpen]=useState(false),[profile,setProfile]=useState({name:'',code:'',faculty:'',email:'',degree:'',department:'',avatarUrl:''}),[uploadName,setUploadName]=useState(''),[uploadFile,setUploadFile]=useState('');
  useEffect(() => {
    fetch('/api/auth/me').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(account => {
      if (account.role !== 'lecturer') throw new Error();
      setProfile(previous => ({
        ...previous,
        name: account.name,
        code: account.code,
        faculty: account.faculty,
        avatarUrl: account.avatar || previous.avatarUrl || ''
      }));
      if (account.code) {
        fetch(`/api/lecturer/profile?lecturerCode=${encodeURIComponent(account.code)}`)
          .then(res => res.ok ? res.json() : null)
          .then(detail => {
            if (!detail) return;
            setProfile(previous => {
              const merged = {
                ...previous,
                name: detail.fullName || previous.name,
                fullName: detail.fullName || previous.name,
                code: detail.lecturerCode || previous.code,
                email: detail.email || previous.email,
                faculty: detail.faculty || previous.faculty,
                degree: detail.degree || '',
                department: detail.department || '',
                avatarUrl: detail.avatarUrl || previous.avatarUrl || ''
              };
              try {
                const stored = JSON.parse(window.sessionStorage.getItem('saf-account-profile') || '{}');
                window.sessionStorage.setItem('saf-account-profile', JSON.stringify({ ...stored, ...merged }));
              } catch {}
              return merged;
            });
          })
          .catch(() => {});
      }
    }).catch(() => window.location.replace('/login'));
  }, []);
  const removeToast = (id) => {
    setToasts((previous) => previous.filter((item) => item.id !== id));
  };
  const notify = (message, type = 'info') => {
    if (!message) return;
    const id = Date.now() + Math.random();
    setToasts((previous) => [...previous, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((item) => item.id !== id));
    }, 4000);
  };
  const [subjects, setSubjects] = useState([]);
  const [documents, setSearchDocuments] = useState([]);
  useEffect(() => {
    fetch('/api/subjects').then(response => {
      if (!response.ok) throw new Error('Không tải được môn học.');
      return response.json();
    }).then(items => setSubjects(items.map(item => ({ ...item, name: item.title, color: 'blue' }))))
      .catch(error => notify(error.message, 'error'));
    fetch('/api/v1/resources?size=50&lecturerOnly=true').then(response => {
      if (!response.ok) throw new Error('Không tải được tài liệu.');
      return response.json();
    }).then(items => setSearchDocuments(items.map(item => ({ ...item, name: item.title }))))
      .catch(error => notify(error.message, 'error'));
  }, []);
  const [questionList, setQuestionList] = useState([]);
  const [modalComments, setModalComments] = useState([]);
  const [verifications, setVerifications] = useState([]);

  // Tự động tải câu hỏi mới nhất từ Database backend & LocalStorage
  useEffect(() => {
    const loadQuestions = async () => {
      try {
        const res = await fetch('/api/posts');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            const apiItems = data
              .filter(p => p.status === 'approved' && (!p.type || p.type === 'question' || p.type === 'article'))
              .map(mapPostToLecturerQuestion);
            setQuestionList(apiItems);
          }
        }
      } catch (e) {
        console.warn('Backend API error:', e);
      }
    };

    const loadVerifications = async () => {
      try {
        const res = await fetch('/api/posts/verifications');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setVerifications(data);
          }
        }
      } catch (e) {
        console.warn('Lỗi tải danh sách xác minh:', e);
      }
    };

    loadQuestions();
    loadVerifications();

    const handleNewPost = (e) => {
      if (e.detail && e.detail.status === 'approved' && (!e.detail.type || e.detail.type === 'question')) {
        const newQ = mapPostToLecturerQuestion(e.detail);
        setQuestionList(prev => [newQ, ...prev.filter(x => (x.title || '').trim().toLowerCase() !== (newQ.title || '').trim().toLowerCase())]);
      }
    };

    const handleCommentAdded = (e) => {
      if (e.detail) {
        const { postId, postTitle, comment } = e.detail;
        setQuestionList(prev => prev.map(q => {
          const isMatch = (postId && String(q.id) === String(postId)) ||
                          (q.raw?.id && postId && String(q.raw.id) === String(postId)) ||
                          (postTitle && q.title && postTitle.trim().toLowerCase() === postTitle.trim().toLowerCase());
          if (isMatch) {
            const currentReplies = Number(q.replies) || 0;
            return {
              ...q,
              replies: currentReplies + 1,
              raw: {
                ...(q.raw || {}),
                comments: [...(q.raw?.comments || []), comment],
                commentsCount: currentReplies + 1
              }
            };
          }
          return q;
        }));
        setQuestion(prev => {
          if (!prev) return null;
          const isMatch = (postId && String(prev.id) === String(postId)) ||
                          (prev.raw?.id && postId && String(prev.raw.id) === String(postId)) ||
                          (postTitle && prev.title && postTitle.trim().toLowerCase() === postTitle.trim().toLowerCase());
          if (isMatch) {
            return { ...prev, replies: (Number(prev.replies) || 0) + 1 };
          }
          return prev;
        });
      }
      loadVerifications();
    };

    const handleCommentLiked = (e) => {
      if (e.detail?.commentId != null) {
        const { commentId, likesCount } = e.detail;
        setModalComments(prev => prev.map(c => 
          String(c.id) === String(commentId) ? { ...c, upvotesCount: likesCount, likes: likesCount } : c
        ));
      }
    };

    window.addEventListener('saf-post-created', handleNewPost);
    window.addEventListener('saf-comment-added', handleCommentAdded);
    window.addEventListener('saf-comment-liked', handleCommentLiked);
    const handleStorage = () => {
      loadQuestions();
      loadVerifications();
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('saf-post-created', handleNewPost);
      window.removeEventListener('saf-comment-added', handleCommentAdded);
      window.removeEventListener('saf-comment-liked', handleCommentLiked);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const searchResults=useMemo(()=>{
    const q=search.trim().toLowerCase(); 
    if(!q)return []; 
    return [
      ...questionList.filter(x=>`${x.title} ${x.student}`.toLowerCase().includes(q)).map(x=>({type:'Câu hỏi',title:x.title,icon:MessageCircle,page:'questions',item:x})),
      ...documents.filter(x=>x.name.toLowerCase().includes(q)).map(x=>({type:'Tài liệu',title:x.name,icon:FileText,page:'documents'}))
    ].slice(0,5);
  },[search, questionList, documents]);

  const navigate=id=>{setPage(id === 'verification' ? 'questions' : id);setMenuOpen(false);setSearchOpen(false)};
  const handleLogout=()=>{window.sessionStorage.removeItem('saf-auth-role');window.location.replace('/')};
  const openAction=id=>{setModal(id)};
  const [subjectFilter, setSubjectFilter] = useState('Tất cả môn học');
  const onSelectQuestion = async (q) => {
    setQuestion(q);

    let initialComments = [];
    if (Array.isArray(q.comments)) {
      initialComments = q.comments;
    } else if (q.raw && Array.isArray(q.raw.comments)) {
      initialComments = q.raw.comments;
    }

    try {
      const customPosts = JSON.parse(localStorage.getItem('saf_custom_posts') || '[]');
      const matched = customPosts.find(p => 
        (q.id && String(p.id) === String(q.id)) ||
        (q.raw?.id && String(p.id) === String(q.raw.id)) ||
        (p.title && q.title && p.title.trim().toLowerCase() === q.title.trim().toLowerCase())
      );
      if (matched && Array.isArray(matched.comments) && matched.comments.length > initialComments.length) {
        initialComments = matched.comments;
      }
    } catch {}

    setModalComments(initialComments);

    const targetId = (q.id && !isNaN(Number(q.id))) ? q.id : (q.raw?.id && !isNaN(Number(q.raw.id)) ? q.raw.id : null);
    if (targetId) {
      try {
        const res = await fetch(`/api/posts/${targetId}`);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.comments)) {
            setModalComments(data.comments);
          }
        }
      } catch (err) {
        console.warn('Lỗi tải bình luận cho câu hỏi:', err);
      }
    }
  };

  const selectSubject = subject => { setSubjectFilter(subject); navigate('questions'); };
  const closeQuestion = () => setQuestion(null);

  // Lắng nghe bình luận realtime khi đang mở modal
  useEffect(() => {
    const handleRealtimeComment = (e) => {
      if (!e.detail || !question) return;
      const { postId, postTitle, comment } = e.detail;
      const targetId = (question.id && !isNaN(Number(question.id))) ? question.id : (question.raw?.id && !isNaN(Number(question.raw.id)) ? question.raw.id : null);
      const isMatch = (targetId && postId && String(targetId) === String(postId)) ||
                      (postTitle && question.title && postTitle.trim().toLowerCase() === question.title.trim().toLowerCase());
      if (isMatch && comment) {
        setModalComments(prev => {
          if (prev.some(c => String(c.id) === String(comment.id) && c.content === comment.content)) return prev;
          return [...prev, comment];
        });
      }
    };
    window.addEventListener('saf-comment-added', handleRealtimeComment);
    return () => window.removeEventListener('saf-comment-added', handleRealtimeComment);
  }, [question]);
  const unread=noticeList.filter(n=>n.unread).length;
  const markNotificationRead=title=>setNoticeList(list=>list.map(item=>item.title===title?{...item,unread:false}:item));
  const handleUpload=e=>{e.preventDefault();setModal(null);setUploadName('');setUploadFile('');notify('Tài liệu đã được thêm vào kho', 'success');};
  const uploadModal=modal==='upload';
  const modalConfig=modalText[modal];

    const handleApproveQuestion = async (targetQuestion) => {
    let targetPostId = null;
    if (targetQuestion.id && !isNaN(Number(targetQuestion.id))) {
      targetPostId = targetQuestion.id;
    } else if (targetQuestion.raw?.id && !isNaN(Number(targetQuestion.raw.id))) {
      targetPostId = targetQuestion.raw.id;
    }

    if (targetPostId) {
      try {
        await fetch(`/api/posts/${targetPostId}/approve`, { method: 'POST' });
      } catch (e) {
        console.warn('API error approving post:', e);
      }
    }

    try {
      const customPosts = JSON.parse(localStorage.getItem('saf_custom_posts') || '[]');
      const updated = customPosts.map(p => {
        const isMatch = (targetPostId && String(p.id) === String(targetPostId)) ||
                        (p.title && targetQuestion.title && p.title.trim().toLowerCase() === targetQuestion.title.trim().toLowerCase());
        if (isMatch) {
          return { ...p, status: 'approved' };
        }
        return p;
      });
      localStorage.setItem('saf_custom_posts', JSON.stringify(updated));
      localStorage.setItem('saf_post_approved_event', JSON.stringify({
        id: targetPostId || targetQuestion.id,
        title: targetQuestion.title,
        status: 'approved',
        timestamp: Date.now()
      }));

      window.dispatchEvent(new CustomEvent('saf-post-approved', {
        detail: {
          id: targetPostId || targetQuestion.id,
          title: targetQuestion.title,
          status: 'approved'
        }
      }));
    } catch (e) {
      console.error(e);
    }

    setQuestionList(list => list.map(item => {
      const isMatch = (targetPostId && String(item.id) === String(targetPostId)) ||
                      (item.title && targetQuestion.title && item.title.trim().toLowerCase() === targetQuestion.title.trim().toLowerCase());
      if (isMatch) {
        return { ...item, status: 'approved' };
      }
      return item;
    }));

    notify('Đã duyệt câu hỏi! Câu hỏi hiện đã hiển thị công khai trên Bảng tin cho toàn bộ sinh viên cùng thảo luận.', 'success');
  };

  const handleVerifyAnswer = async (item) => {
    try {
      const res = await fetch(`/api/posts/${item.postId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commentId: item.commentId || item.id,
          lecturerName: profile.name || 'ThS. Nguyễn Minh Nhật',
          summary: item.answer
        })
      });

      if (res.ok) {
        const updatedPost = await res.json();

        setVerifications(prev => prev.map(v => 
          (String(v.commentId || v.id) === String(item.commentId || item.id)) ? { ...v, isVerified: true } : v
        ));

        setModalComments(prev => prev.map(c => 
          (String(c.id) === String(item.commentId || item.id)) ? { ...c, isVerifiedChoice: true, isVerified: true } : c
        ));

        setQuestionList(prev => prev.map(q => {
          if (String(q.id) === String(item.postId)) {
            return {
              ...q,
              hasVerified: true,
              verifiedAnswer: updatedPost.verifiedAnswer
            };
          }
          return q;
        }));

        try {
          const customPosts = JSON.parse(localStorage.getItem('saf_custom_posts') || '[]');
          let found = false;
          const updated = customPosts.map(p => {
            if (String(p.id) === String(item.postId)) {
              found = true;
              const updatedComments = (Array.isArray(p.comments) ? p.comments : []).map(c => {
                if (String(c.id) === String(item.commentId || item.id)) {
                  return { ...c, isVerifiedChoice: true, isVerified: true };
                }
                return c;
              });
              return {
                ...p,
                hasVerifiedAnswer: true,
                verifiedAnswer: updatedPost.verifiedAnswer,
                comments: updatedComments
              };
            }
            return p;
          });
          if (!found) {
            updated.unshift(updatedPost);
          }
          localStorage.setItem('saf_custom_posts', JSON.stringify(updated));
          localStorage.setItem('saf_answer_verified_event', JSON.stringify({
            postId: item.postId,
            commentId: item.commentId || item.id,
            verifiedAnswer: updatedPost.verifiedAnswer,
            timestamp: Date.now()
          }));

          window.dispatchEvent(new CustomEvent('saf-answer-verified', {
            detail: {
              postId: item.postId,
              commentId: item.commentId || item.id,
              verifiedAnswer: updatedPost.verifiedAnswer
            }
          }));
        } catch (e) {
          console.error(e);
        }

        notify('Đã xác minh câu trả lời học thuật! Đáp án chính thức đã hiển thị trên bài đăng của sinh viên.', 'success');
      }
    } catch (err) {
      console.error('Lỗi khi xác minh câu trả lời:', err);
      notify('Có lỗi xảy ra khi xác minh câu trả lời.', 'error');
    }
  };

  const handleToggleVerifyComment = async (cmt, currentQuestion, forcedStatus = null) => {
    const qId = currentQuestion?.id || currentQuestion?.raw?.id;
    if (!qId || !cmt?.id) return;

    const newStatus = forcedStatus !== null ? forcedStatus : !(cmt.isVerifiedChoice || cmt.isVerified);

    // Cập nhật ngay trên giao diện modal bình luận
    setModalComments(prev => prev.map(c => {
      if (String(c.id) === String(cmt.id)) {
        return { 
          ...c, 
          isVerifiedChoice: newStatus, 
          isVerified: newStatus,
          verifiedBy: newStatus ? (profile.name || 'ThS. Nguyễn Minh Nhật') : null
        };
      }
      return c;
    }));

    // Cập nhật câu hỏi hiện tại
    setQuestion(prev => prev ? {
      ...prev,
      hasVerified: newStatus,
      hasVerifiedAnswer: newStatus
    } : null);

    // Cập nhật danh sách câu hỏi
    setQuestionList(prev => prev.map(q => {
      if (String(q.id) === String(qId)) {
        return { ...q, hasVerified: newStatus, hasVerifiedAnswer: newStatus };
      }
      return q;
    }));

    try {
      const res = await fetch(`/api/posts/${qId}/comments/${cmt.id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verified: newStatus,
          lecturerCode: 'GV-00128',
          lecturerName: profile.name || 'ThS. Nguyễn Minh Nhật'
        })
      });

      if (res.ok) {
        const data = await res.json();
        const verifiedAnswer = data.post?.verifiedAnswer || {
          isVerified: newStatus,
          verifiedBy: profile.name || 'ThS. Nguyễn Minh Nhật',
          badgeText: `Đáp án được bảo chứng bởi ${profile.name || 'ThS. Nguyễn Minh Nhật'} (Khoa Đào tạo Quốc tế CMU)`,
          summary: cmt.content,
          verifiedDate: new Date().toISOString()
        };

        window.dispatchEvent(new CustomEvent('saf-answer-verified', {
          detail: {
            postId: qId,
            commentId: cmt.id,
            isVerified: newStatus,
            verifiedAnswer
          }
        }));

        localStorage.setItem('saf_answer_verified_event', JSON.stringify({
          postId: qId,
          commentId: cmt.id,
          isVerified: newStatus,
          verifiedAnswer,
          timestamp: Date.now()
        }));

        notify(newStatus ? 'Đã xác nhận đây là câu trả lời chính xác!' : 'Đã hủy xác nhận câu trả lời.', newStatus ? 'success' : 'info');
      } else {
        if (newStatus) {
          handleVerifyAnswer({
            commentId: cmt.id,
            postId: qId,
            answer: cmt.content,
            author: cmt.author || cmt.authorName
          });
        }
      }
    } catch (err) {
      console.warn('Lỗi khi toggle xác nhận:', err);
      if (newStatus) {
        handleVerifyAnswer({
          commentId: cmt.id,
          postId: qId,
          answer: cmt.content,
          author: cmt.author || cmt.authorName
        });
      }
    }
  };

  return <div className="lecturer-app">
   <LecturerShell
     subjects={subjects}
     profileStats={{
       questions: questionList.length,
       verified: verifications.filter(v => v.isVerified).length,
       documents: documents.length
     }}
     navItems={navItems.map(item => item.id === 'questions' ? { ...item, badge: questionList.length > 0 ? String(questionList.length) : undefined } : item.id === 'chat' ? { ...item, unreadCount: directUnreadCount } : item)}
     page={page} navigate={navigate} profile={profile}
     onProfile={() => setProfileOpen(true)} onLogout={handleLogout}
     onUpload={() => setModal('upload')} onGuide={() => setModal('guide')} onSubject={selectSubject}
     menuOpen={menuOpen} setMenuOpen={setMenuOpen} search={search} setSearch={setSearch}
     searchOpen={searchOpen} setSearchOpen={setSearchOpen} searchResults={searchResults}
     onSearchResult={result => { navigate(result.page); if (result.page === 'questions') setQuestion(result.item); }}
     notifOpen={notifOpen} setNotifOpen={setNotifOpen} noticeList={noticeList} setNoticeList={setNoticeList}
     onNotification={item => { markNotificationRead(item.title); setNotifOpen(false); navigate(item.page); }}
     onAllNotifications={() => { setNotifOpen(false); setAllNotificationsOpen(true); }}
   >
     <main id="lecturer-content" tabIndex={-1}>
       {page === 'questions' ? <QuestionsPage onQuestion={onSelectQuestion} onAction={openAction} onApprove={handleApproveQuestion} subject={subjectFilter} onSubjectChange={setSubjectFilter} questions={questionList}/>
         : page === 'chat' ? <ChatPage />
         : page === 'documents' ? <DocumentsPage onAction={openAction}/>
         : <Dashboard onNavigate={navigate} onQuestion={onSelectQuestion} onAction={openAction} onApprove={handleApproveQuestion} profile={profile} questions={questionList}/>}
     </main>
   </LecturerShell>
   {profileOpen && (
     <LecturerProfileModal
       key={`${profile.code}-${profile.name}-${profile.avatarUrl}`}
       isOpen={profileOpen}
       profile={profile}
       onClose={() => setProfileOpen(false)}
       onLogout={handleLogout}
       onShowToast={notify}
       onUpdated={(updated) => {
         setProfile(updated);
         try {
           const stored = JSON.parse(window.sessionStorage.getItem('saf-account-profile') || '{}');
           window.sessionStorage.setItem('saf-account-profile', JSON.stringify({ ...stored, ...updated }));
         } catch {}
       }}
     />
   )}
   {allNotificationsOpen&&<Modal title="Tất cả thông báo" description={`${unread} thông báo chưa đọc`} onClose={()=>setAllNotificationsOpen(false)} footer={<button className="button button-outline" onClick={()=>setNoticeList(list=>list.map(item=>({...item,unread:false})))}>Đánh dấu tất cả đã đọc</button>}><div className="all-notifications-list">{noticeList.map(n=>{const Icon=notificationIcons[n.icon]||FileText;return <button className={`notification-item ${n.unread?'unread':''}`} key={n.title} onClick={()=>{markNotificationRead(n.title);setAllNotificationsOpen(false);navigate(n.page)}}><span className={`notification-icon ${n.color}`}><Icon size={17}/></span><span className="notification-copy"><b>{n.title}</b><small>{n.description}</small><time>{n.time}</time></span>{n.unread&&<i/>}</button>})}</div></Modal>}
   {modal === 'guide' && (
     <LecturerGuideModal
       isOpen
       onClose={() => setModal(null)}
       profile={profile}
       subjects={subjects}
       onShowToast={notify}
       onPublished={(savedPost) => {
         if (!savedPost) return;
         const mapped = mapPostToLecturerQuestion(savedPost);
         setQuestionList((prev) =>
           prev.some((item) => String(item.id) === String(mapped.id)) ? prev : [mapped, ...prev]
         );
       }}
     />
   )}
   {uploadModal&&<Modal title="Tải tài liệu mới" description="Chia sẻ tài liệu học tập với sinh viên." onClose={()=>setModal(null)}><form className="upload-form" onSubmit={handleUpload}><label className="dropzone"><Upload size={24}/><b>{uploadFile||'Chọn tệp hoặc kéo thả vào đây'}</b><span>PDF, DOCX, PPTX · tối đa 25 MB</span><input type="file" accept=".pdf,.docx,.pptx" onChange={e=>setUploadFile(e.target.files?.[0]?.name||'')}/></label><label className="modal-field">Tên tài liệu<input required value={uploadName} onChange={e=>setUploadName(e.target.value)} placeholder="Nhập tên tài liệu"/></label><div className="modal-field"><span>Môn học</span><CustomSelect ariaLabel="Môn học" required defaultValue="" placeholder="Chọn môn học" variant="white" options={subjects.map(c=>({ value: c.name || c.title, label: c.name || c.title }))}/></div><div className="modal-footer"><button type="button" className="button button-outline" onClick={()=>setModal(null)}>Hủy</button><button className="button button-primary"><Upload size={16}/>Tải tài liệu</button></div></form></Modal>}
   {modalConfig&&<Modal title={modalConfig[0]} description={modalConfig[1]} onClose={()=>setModal(null)}><label className="modal-field">{modalConfig[2]||'Nội dung'}{modal==='criteria'?<div className="criteria-list"><p><Check size={15}/>Thông tin chính xác và có căn cứ học thuật</p><p><Check size={15}/>Giải thích rõ ràng, dễ hiểu</p><p><Check size={15}/>Tôn trọng và phù hợp với câu hỏi</p></div>:<textarea rows="4" placeholder={modalConfig[2]||'Nhập nội dung...'} />}</label><div className="modal-footer"><button className="button button-outline" onClick={()=>setModal(null)}>Hủy</button><button className="button button-primary" onClick={()=>{setModal(null);notify('Đã ghi nhận thao tác của thầy')}}>Xác nhận</button></div></Modal>}
       {question && (
      <PostDetailModal
        isOpen={Boolean(question)}
        onClose={closeQuestion}
        post={{
          ...question.raw,
          id: question.id || question.raw?.id,
          title: question.title || question.raw?.title,
          content: question.excerpt || question.content || question.raw?.content,
          subjectCode: question.raw?.subjectCode || question.subjectCode || (question.subject === 'Kỹ thuật phần mềm' ? 'CMU-SE450' : question.subject === 'Cơ sở dữ liệu' ? 'CMU-CS203' : 'CMU-SE450'),
          subject: question.subject || question.raw?.subject || 'Kỹ thuật phần mềm',
          tags: question.raw?.tags || [question.subject || 'Kỹ thuật phần mềm'],
          author: question.raw?.author || {
            name: question.student || 'Trần Trung Kiên',
            role: 'Sinh viên',
            cohort: 'Khóa K28',
            avatar: question.raw?.authorAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128'
          },
          createdAt: question.time || question.raw?.createdAt || 'Vừa xong',
          comments: modalComments,
          stats: {
            upvotes: question.raw?.stats?.upvotes || 0,
            comments: modalComments.length,
            isUpvoted: false
          }
        }}
        isLecturer={true}
        lecturerProfile={profile}
        onOpenPdfModal={({ title }) => notify('Mở tài liệu: ' + title, 'info')}
        onShowToast={(msg, type = 'info') => notify(msg, type)}
        onToggleVerify={(cmt, newStatus) => handleToggleVerifyComment(cmt, question, newStatus)}
      />
    )}
    <ForumToastList toasts={toasts} onRemoveToast={removeToast} />
    <ChatNotificationManager
      enabled
      onShowToast={notify}
      onOpenChat={() => navigate('chat')}
    />
    <button className="help-button" onClick={()=>notify('Trung tâm trợ giúp', 'info')} aria-label="Trợ giúp"><CircleHelp size={20}/></button>
  </div>;
}
