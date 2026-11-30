package com.csit321g5.unbo.pacepulse.service;

import com.csit321g5.unbo.pacepulse.entity.Instructor;
import com.csit321g5.unbo.pacepulse.repository.InstructorRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class InstructorService {
    @Autowired
    private InstructorRepository repo;

    public Instructor create(Instructor instructor) { return repo.save(instructor); }
    public List<Instructor> getAll() { return repo.findAll(); }
    public Instructor update(Long id, Instructor updated) {
        Instructor existing = repo.findById(id).orElseThrow(() -> new NoSuchElementException("Instructor not found"));
        existing.setName(updated.getName());
        existing.setDepartment(updated.getDepartment());
        return repo.save(existing);
    }
    public String delete(Long id) {
        repo.deleteById(id);
        return "Instructor deleted successfully.";
    }
}