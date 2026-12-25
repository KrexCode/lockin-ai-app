package com.lockin.repository;

import com.lockin.entity.UserWorkspaceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserWorkspaceRepository extends JpaRepository<UserWorkspaceEntity, Long> {
}
