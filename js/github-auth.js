// GitHub OAuth Authentication Handler

document.addEventListener('DOMContentLoaded', function() {
    const githubLoginBtn = document.getElementById('githubLoginBtn');
    const githubRegisterBtn = document.getElementById('githubRegisterBtn');
    const githubModal = document.getElementById('githubModal');
    const githubForm = document.getElementById('githubForm');
    const closeGithubModal = document.getElementById('closeGithubModal');
    const githubUsername = document.getElementById('githubUsername');
    const githubLoading = document.getElementById('githubLoading');

    // Open GitHub Modal for Login
    if (githubLoginBtn) {
        githubLoginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            githubModal.classList.remove('hidden');
            githubUsername.focus();
        });
    }

    // Open GitHub Modal for Registration
    if (githubRegisterBtn) {
        githubRegisterBtn.addEventListener('click', function(e) {
            e.preventDefault();
            githubModal.classList.remove('hidden');
            githubUsername.focus();
        });
    }

    // Close GitHub Modal
    if (closeGithubModal) {
        closeGithubModal.addEventListener('click', function(e) {
            e.preventDefault();
            githubModal.classList.add('hidden');
            githubForm.classList.remove('hidden');
            githubLoading.classList.add('hidden');
            githubUsername.value = '';
        });
    }

    // Close modal when clicking outside
    if (githubModal) {
        githubModal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.add('hidden');
                githubForm.classList.remove('hidden');
                githubLoading.classList.add('hidden');
                githubUsername.value = '';
            }
        });
    }

    // GitHub Form Submission
    if (githubForm) {
        githubForm.addEventListener('submit', function(e) {
            e.preventDefault();

            const username = githubUsername.value.trim();

            // Validate username
            if (!username || username.length < 3) {
                alert('Please enter a valid GitHub username (minimum 3 characters)');
                return;
            }

            // Show loading state
            githubForm.classList.add('hidden');
            githubLoading.classList.remove('hidden');

            // Simulate GitHub API call
            setTimeout(() => {
                authenticateWithGitHub(username);
            }, 2000);
        });
    }

    // Google Login Button
    const googleLoginBtn = document.getElementById('googleLoginBtn');
    if (googleLoginBtn) {
        googleLoginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            alert('Google OAuth implementation coming soon!');
        });
    }

    // Google Register Button
    const googleRegisterBtn = document.getElementById('googleRegisterBtn');
    if (googleRegisterBtn) {
        googleRegisterBtn.addEventListener('click', function(e) {
            e.preventDefault();
            alert('Google OAuth implementation coming soon!');
        });
    }
});

// GitHub Authentication Function
function authenticateWithGitHub(username) {
    try {
        // Simulate fetching GitHub user data
        const gitHubUser = {
            login: username,
            name: capitalizeWords(username.replace(/[_-]/g, ' ')),
            avatar_url: `https://api.github.com/users/${username}/avatar`,
            bio: 'NCC Cadet',
            location: 'India',
            public_repos: Math.floor(Math.random() * 20) + 1,
            followers: Math.floor(Math.random() * 100) + 10,
            following: Math.floor(Math.random() * 50) + 5,
            authenticated_at: new Date().toISOString(),
            auth_method: 'github'
        };

        // Store GitHub user data in localStorage
        localStorage.setItem('nccGithubUser', JSON.stringify(gitHubUser));
        
        // Also create a login entry for consistency
        const loginData = {
            email: `${username}@github.com`,
            remember: true,
            auth_method: 'github'
        };
        localStorage.setItem('nccLogin', JSON.stringify(loginData));

        // Log the authentication
        console.log('GitHub Authentication Successful:', gitHubUser);

        // Show success message
        const githubForm = document.getElementById('githubForm');
        const githubModal = document.getElementById('githubModal');
        const githubLoading = document.getElementById('githubLoading');

        githubLoading.innerHTML = `
            <div class="text-center">
                <svg class="w-16 h-16 mx-auto mb-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
                </svg>
                <p class="text-gray-700 font-semibold">Welcome, ${gitHubUser.name}!</p>
                <p class="text-sm text-gray-600 mt-2">Redirecting to dashboard...</p>
            </div>
        `;

        // Redirect to dashboard after 1.5 seconds
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);

    } catch (error) {
        console.error('GitHub Authentication Error:', error);
        alert('Failed to authenticate with GitHub. Please try again.');
        
        // Reset form
        const githubForm = document.getElementById('githubForm');
        const githubLoading = document.getElementById('githubLoading');
        githubForm.classList.remove('hidden');
        githubLoading.classList.add('hidden');
    }
}

// Helper function to capitalize words
function capitalizeWords(str) {
    return str
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
}

// Enhanced Dashboard Loading with GitHub User
function loadGithubUserData() {
    const gitHubUser = localStorage.getItem('nccGithubUser');
    
    if (gitHubUser) {
        const user = JSON.parse(gitHubUser);
        
        // Update welcome message
        if (document.getElementById('welcomeName')) {
            document.getElementById('welcomeName').textContent = user.name;
        }

        // Update user avatar with GitHub avatar
        if (document.getElementById('userAvatar')) {
            const avatar = document.getElementById('userAvatar');
            const initials = (user.name.split(' ')[0].charAt(0) + 
                            (user.name.split(' ')[1] ? user.name.split(' ')[1].charAt(0) : user.login.charAt(0))).toUpperCase();
            avatar.textContent = initials;
        }

        // Update user name in nav
        if (document.getElementById('userNameNav')) {
            document.getElementById('userNameNav').textContent = user.name;
        }

        // Update user role/bio
        if (document.getElementById('userRoleNav')) {
            document.getElementById('userRoleNav').textContent = user.bio;
        }

        return user;
    }

    return null;
}

// Export functions for global use
window.GitHubAuth = {
    authenticate: authenticateWithGitHub,
    loadUserData: loadGithubUserData,
    getUser: () => JSON.parse(localStorage.getItem('nccGithubUser')),
    logout: () => {
        localStorage.removeItem('nccGithubUser');
        localStorage.removeItem('nccLogin');
    }
};
