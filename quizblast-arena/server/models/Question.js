class Question {
  constructor(data) {
    this.id = data.id || null;
    this.question = data.question;
    this.answers = data.answers;
    this.correctAnswer = data.correct_answer || data.correctAnswer;
    this.category = data.category || 'general';
    this.difficulty = data.difficulty || 'medium';
  }

  validate() {
    if (!this.question || typeof this.question !== 'string') return false;
    if (!Array.isArray(this.answers) || this.answers.length < 2) return false;
    if (!Number.isInteger(this.correctAnswer) || this.correctAnswer < 0 || this.correctAnswer >= this.answers.length) return false;
    return true;
  }

  checkAnswer(answerIndex) {
    return answerIndex === this.correctAnswer;
  }

  toJSON() {
    return {
      question: this.question,
      answers: this.answers,
      category: this.category,
      difficulty: this.difficulty
      // Note: correctAnswer is NOT sent to clients
    };
  }
}

module.exports = Question;
