package com.csit321g5.unbo.pacepulse.repository;

import com.csit321g5.unbo.pacepulse.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {}