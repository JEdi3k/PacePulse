package com.csit321g5.unbo.pacepulse.repository;

import com.csit321g5.unbo.pacepulse.entity.FeedbackSignal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface FeedbackSignalRepository extends JpaRepository<FeedbackSignal, Long> {}