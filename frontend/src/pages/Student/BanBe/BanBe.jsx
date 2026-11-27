import React, { useMemo, useState } from 'react';

import BanBeCard from './BanBeCard';
import BanBeFilterBar from './BanBeFilterBar';
import LoiMoiKetBanCard from './LoiMoiKetBanCard';

export default function FriendsView({ onShowToast, setActiveTab: setActiveForumTab }) {
  const [activeTab, setActiveTab] = useState('classmates');
  const [searchQuery, setSearchQuery] = useState('');
  const [classmates, setClassmates] = useState([]);
  const [requests, setRequests] = useState([]);

  const filteredClassmates = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return classmates;

    return classmates.filter((student) =>
      [student.name, student.faculty, student.major]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query)
    );
  }, [classmates, searchQuery]);

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return requests;

    return requests.filter((request) =>
      [request.name, request.faculty, request.major, request.message]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query)
    );
  }, [requests, searchQuery]);

  const handleAcceptRequest = (id, name) => {
    setRequests((previousRequests) => previousRequests.filter((request) => request.id !== id));
    if (onShowToast) {
      onShowToast(`Đã đồng ý kết nối học thuật với ${name}!`, 'success');
    }
  };

  const handleRejectRequest = (id) => {
    setRequests((previousRequests) => previousRequests.filter((request) => request.id !== id));
  };

  const handleToggleFriend = (id, name, isCurrentlyFriend) => {
    setClassmates((previousClassmates) =>
      previousClassmates.map((student) =>
        student.id === id ? { ...student, isFriend: !student.isFriend } : student
      )
    );

    if (onShowToast) {
      onShowToast(
        isCurrentlyFriend
          ? `Đã hủy kết nối với ${name}`
          : `Đã gửi lời mời kết nối tới ${name}!`,
        'info'
      );
    }
  };

  return (
    <div className="space-y-5 text-left">
      <p role="status" className="text-xs text-slate-500">Danh sách bạn bè chưa được kết nối với hệ thống.</p>
      <BanBeFilterBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        classmatesCount={classmates.length}
        requestsCount={requests.length}
      />

      {activeTab === 'classmates' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredClassmates.map((student) => (
            <BanBeCard
              key={student.id}
              student={student}
              onToggleFriend={handleToggleFriend}
              onOpenMessages={() => {
                if (setActiveForumTab) setActiveForumTab('groups');
              }}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((request) => (
            <LoiMoiKetBanCard
              key={request.id}
              request={request}
              onAccept={() => handleAcceptRequest(request.id, request.name)}
              onReject={() => handleRejectRequest(request.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
