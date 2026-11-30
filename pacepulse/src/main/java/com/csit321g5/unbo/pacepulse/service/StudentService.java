package com.csit321g5.unbo.pacepulse.service;

import com.csit321g5.unbo.pacepulse.entity.Student;
import com.csit321g5.unbo.pacepulse.repository.StudentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class StudentService {
    @Autowired
    private StudentRepository repo;

    public Student create(Student student) { return repo.save(student); }
    public List<Student> getAll() { return repo.findAll(); }
    public Student update(Long id, Student updated) {
        Student existing = repo.findById(id).orElseThrow(() -> new NoSuchElementException("Student not found"));
        existing.setAnonNickname(updated.getAnonNickname());
        existing.setIsConfused(updated.getIsConfused());
        return repo.save(existing);
    }
    public String delete(Long id) {
        repo.deleteById(id);
        return "Student deleted successfully.";
    }
}